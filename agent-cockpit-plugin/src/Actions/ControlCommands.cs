namespace Loupedeck.AgentCockpitPlugin.Actions
{
    using System;
    using Loupedeck.AgentCockpitPlugin;

    internal static class ControlTargets
    {
        public static AgentSlot? Pinned() => AgentSlotStore.Instance.ControlTarget;

        public static Int32? PinnedAgentIndex() => Pinned()?.Index;

        public static Boolean HasPin() => AgentSlotStore.Instance.HasControlTarget;

        public static Boolean HasPendingDecision()
        {
            var t = Pinned();
            return t?.HasPendingDecision == true;
        }

        public static PendingDecisionKind PendingKind() =>
            Pinned()?.Pending?.Kind ?? PendingDecisionKind.None;
    }

    /// <summary>Left key: Approve, or Switch when a mode change is pending.</summary>
    public class ApproveShellCommand : PluginDynamicCommand
    {
        public ApproveShellCommand()
            : base("Approve", "Approve or Switch when a decision is pending", "Cursor · Agent Cockpit")
        {
            AgentSlotStore.Instance.Changed += () => this.ActionImageChanged();
        }

        protected override void RunCommand(String actionParameter)
        {
            if (!ControlTargets.HasPendingDecision())
            {
                return;
            }

            AgentSlotStore.Instance.ResolvePendingAllow();
            this.ActionImageChanged();
        }

        protected override String GetCommandDisplayName(String actionParameter, PluginImageSize imageSize) =>
            String.Empty;

        protected override BitmapImage GetCommandImage(String actionParameter, PluginImageSize imageSize)
        {
            if (!ControlTargets.HasPendingDecision())
            {
                return CockpitTiles.RenderControl(
                    imageSize,
                    CockpitTiles.ControlKind.Allow,
                    null,
                    CockpitTiles.ControlIdle,
                    armed: false);
            }

            var kind = ControlTargets.PendingKind() == PendingDecisionKind.SwitchMode
                ? CockpitTiles.ControlKind.Switch
                : CockpitTiles.ControlKind.Allow;

            return CockpitTiles.RenderControl(
                imageSize,
                kind,
                ControlTargets.PinnedAgentIndex(),
                CockpitTiles.ApproveHot,
                armed: true);
        }
    }

    /// <summary>Center key: Deny a pending decision.</summary>
    public class DenyShellCommand : PluginDynamicCommand
    {
        public DenyShellCommand()
            : base("Deny", "Deny when a decision is pending", "Cursor · Agent Cockpit")
        {
            AgentSlotStore.Instance.Changed += () => this.ActionImageChanged();
        }

        protected override void RunCommand(String actionParameter)
        {
            if (!ControlTargets.HasPendingDecision())
            {
                return;
            }

            AgentSlotStore.Instance.ResolvePendingSkip();
            this.ActionImageChanged();
        }

        protected override String GetCommandDisplayName(String actionParameter, PluginImageSize imageSize) =>
            String.Empty;

        protected override BitmapImage GetCommandImage(String actionParameter, PluginImageSize imageSize)
        {
            if (!ControlTargets.HasPendingDecision())
            {
                return CockpitTiles.RenderControl(
                    imageSize,
                    CockpitTiles.ControlKind.Deny,
                    null,
                    CockpitTiles.ControlIdle,
                    armed: false);
            }

            return CockpitTiles.RenderControl(
                imageSize,
                CockpitTiles.ControlKind.Deny,
                ControlTargets.PinnedAgentIndex(),
                CockpitTiles.DenyHot,
                armed: true);
        }
    }

    /// <summary>Right key: Kill the pinned agent immediately.</summary>
    public class KillAgentCommand : PluginDynamicCommand
    {
        public KillAgentCommand()
            : base("Kill", "Stop the pinned agent immediately", "Cursor · Agent Cockpit")
        {
            AgentSlotStore.Instance.Changed += () => this.ActionImageChanged();
        }

        protected override void RunCommand(String actionParameter)
        {
            if (!AgentSlotStore.Instance.HasControlTarget)
            {
                PluginLog.Info("Kill ignored — pin an agent first");
                this.ActionImageChanged();
                return;
            }

            AgentSlotStore.Instance.BeginKillPinned();
            this.ActionImageChanged();
        }

        protected override String GetCommandDisplayName(String actionParameter, PluginImageSize imageSize) =>
            String.Empty;

        protected override BitmapImage GetCommandImage(String actionParameter, PluginImageSize imageSize)
        {
            var armed = ControlTargets.HasPin();
            return CockpitTiles.RenderControl(
                imageSize,
                CockpitTiles.ControlKind.Kill,
                ControlTargets.PinnedAgentIndex(),
                armed ? CockpitTiles.Kill : CockpitTiles.ControlIdle,
                armed);
        }
    }
}
