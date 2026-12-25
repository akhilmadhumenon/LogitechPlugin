import { extractPending } from './pendingParse';

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    throw new Error(msg);
  }
}

const fetchWait = extractPending({
  data: {
    conversationMap: {
      b1: {
        toolFormerData: {
          tool: 57,
          name: 'web_fetch',
          status: 'loading',
          params: { url: 'https://example.com' },
          additionalData: { reviewData: { status: 'Requested' } },
        },
      },
    },
  },
});
assert(fetchWait?.kind === 'webFetch', `expected webFetch, got ${JSON.stringify(fetchWait)}`);

const fetchWaitStringParams = extractPending({
  conversationMap: {
    b1: {
      toolFormerData: {
        tool: 57,
        name: 'web_fetch',
        status: 'loading',
        params: '{"url":"https://example.com"}',
        additionalData: { reviewData: { status: 'Requested' } },
      },
    },
  },
});
assert(
  fetchWaitStringParams?.kind === 'webFetch' && fetchWaitStringParams.prompt === 'https://example.com',
  `expected webFetch url prompt, got ${JSON.stringify(fetchWaitStringParams)}`,
);

const idle = extractPending({
  data: {
    conversationMap: {
      b1: { toolFormerData: { tool: 57, status: 'completed', additionalData: { reviewData: { status: 'Done' } } } },
    },
  },
});
assert(idle == null, `expected no pending, got ${JSON.stringify(idle)}`);

console.log('pendingParse.check ok');
