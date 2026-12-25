import type { CompanionPending } from './server';

export type ComposerHandleData = {
  fullConversationHeadersOnly?: unknown;
  conversationMap?: unknown;
  hasBlockingPendingActions?: unknown;
  text?: unknown;
  name?: unknown;
  title?: unknown;
  status?: unknown;
  composerId?: unknown;
  data?: unknown;
  composerData?: unknown;
};

export function unwrapComposerData(raw: unknown): ComposerHandleData | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const root = raw as ComposerHandleData;
  if (root.data && typeof root.data === 'object') {
    const data = root.data as ComposerHandleData;
    if (data.composerData && typeof data.composerData === 'object') {
      return data.composerData as ComposerHandleData;
    }
    return data;
  }
  if (root.composerData && typeof root.composerData === 'object') {
    return root.composerData as ComposerHandleData;
  }
  if (
    'fullConversationHeadersOnly' in root ||
    'conversationMap' in root ||
    'hasBlockingPendingActions' in root ||
    'composerId' in root ||
    'name' in root ||
    'text' in root
  ) {
    return root;
  }
  return undefined;
}

export function extractPending(raw: unknown): CompanionPending | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const root = raw as Record<string, unknown>;
  const data = unwrapComposerData(raw) as Record<string, unknown> | undefined;
  const candidates: unknown[] = [
    root.pending,
    root.pendingDecision,
    root.pendingUserDecision,
    data?.pending,
    data?.pendingDecision,
    dig(root, ['data', 'pending']),
    dig(root, ['data', 'pendingDecision']),
  ];

  for (const c of candidates) {
    const parsed = parsePendingObject(c);
    if (parsed) {
      return parsed;
    }
  }

  for (const source of [root, data]) {
    if (!source) {
      continue;
    }
    for (const key of ['pendingUserDecisionGroup', 'pendingDecisions', 'blockingDecisions']) {
      const arr = source[key];
      if (Array.isArray(arr) && arr.length > 0) {
        const parsed = parsePendingObject(arr[0]);
        if (parsed) {
          return parsed;
        }
      } else if (arr && typeof arr === 'object') {
        const nested = (arr as Record<string, unknown>).pendingDecisions;
        if (nested && typeof nested === 'object') {
          for (const item of Object.values(nested as Record<string, unknown>)) {
            const parsed = parsePendingObject(item);
            if (parsed) {
              return parsed;
            }
          }
        }
      }
    }
  }

  const fromBubbles = pendingFromConversation(data?.conversationMap ?? root.conversationMap);
  if (fromBubbles) {
    return fromBubbles;
  }

  const tool = root.blockingTool ?? root.clientSideTool ?? data?.blockingTool ?? data?.clientSideTool;
  if (tool !== undefined && tool !== null && tool !== '') {
    const fromTool = kindFromTool(tool);
    if (fromTool.kind !== 'none') {
      return fromTool;
    }
  }

  if (
    data?.hasBlockingPendingActions === true ||
    root.hasBlockingPendingActions === true ||
    dig(root, ['data', 'hasBlockingPendingActions']) === true
  ) {
    return { kind: 'shell', prompt: 'Permission required' };
  }

  return null;
}

function pendingFromConversation(conversationMap: unknown): CompanionPending | null {
  if (!conversationMap || typeof conversationMap !== 'object') {
    return null;
  }

  const bubbles = Object.values(conversationMap as Record<string, unknown>);
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const bubble = bubbles[i];
    if (!bubble || typeof bubble !== 'object') {
      continue;
    }
    const toolFormer = (bubble as Record<string, unknown>).toolFormerData;
    if (!toolFormer || typeof toolFormer !== 'object') {
      continue;
    }
    const t = toolFormer as Record<string, unknown>;
    const additional = t.additionalData && typeof t.additionalData === 'object'
      ? (t.additionalData as Record<string, unknown>)
      : undefined;
    const reviewData = additional?.reviewData && typeof additional.reviewData === 'object'
      ? (additional.reviewData as Record<string, unknown>)
      : undefined;
    const status = String(t.status ?? '');
    const review = String(reviewData?.status ?? additional?.status ?? '');
    const waiting =
      /pending|requested/i.test(status) ||
      /requested/i.test(review);
    if (!waiting) {
      continue;
    }
    const fromTool = kindFromTool(t.tool ?? t.toolName ?? t.name);
    if (fromTool.kind === 'none') {
      continue;
    }
    const params = parseParams(t.params);
    const prompt = String(params?.command ?? params?.url ?? t.name ?? '');
    return {
      kind: fromTool.kind,
      prompt: prompt || undefined,
      targetMode: String(params?.toModeId ?? params?.targetMode ?? '') || undefined,
    };
  }

  return null;
}

function parseParams(raw: unknown): Record<string, unknown> | undefined {
  if (raw && typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function dig(obj: Record<string, unknown>, pathParts: string[]): unknown {
  let cur: unknown = obj;
  for (const p of pathParts) {
    if (!cur || typeof cur !== 'object') {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

function parsePendingObject(value: unknown): CompanionPending | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const o = value as Record<string, unknown>;
  const fromTool = kindFromTool(o.clientSideTool ?? o.toolName ?? o.tool ?? o.kind);
  if (fromTool.kind !== 'none') {
    const prompt = String(o.prompt ?? o.command ?? o.title ?? o.explanation ?? '');
    const targetMode = String(o.toModeId ?? o.targetMode ?? o.mode ?? '');
    return {
      kind: fromTool.kind,
      prompt: prompt || undefined,
      targetMode: targetMode || undefined,
    };
  }
  return null;
}

export function kindFromTool(tool: unknown): CompanionPending {
  if (typeof tool === 'number' || (typeof tool === 'string' && /^\d+$/.test(tool))) {
    const n = Number(tool);
    if (n === 15) {
      return { kind: 'shell' };
    }
    if (n === 19 || n === 49) {
      return { kind: 'mcp' };
    }
    if (n === 52) {
      return { kind: 'switchMode' };
    }
    if (n === 18 || n === 57) {
      return { kind: 'webFetch' };
    }
  }
  return kindFromToolName(String(tool ?? ''));
}

function kindFromToolName(tool: string): CompanionPending {
  const t = tool.toLowerCase();
  if (!t) {
    return { kind: 'none' };
  }
  if (t.includes('switch_mode') || t.includes('switchmode') || t.includes('switch mode')) {
    return { kind: 'switchMode' };
  }
  if (t.includes('web_fetch') || t.includes('webfetch') || t.includes('web_search') || t.includes('fetch')) {
    return { kind: 'webFetch' };
  }
  if (t.includes('mcp')) {
    return { kind: 'mcp' };
  }
  if (
    t.includes('terminal') ||
    t.includes('shell') ||
    t.includes('run_terminal') ||
    t.includes('runterminal')
  ) {
    return { kind: 'shell' };
  }
  return { kind: 'none' };
}
