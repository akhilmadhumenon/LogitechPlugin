namespace Loupedeck.AgentCockpitPlugin.Actions
{
    using System;
    using System.Diagnostics;
    using System.IO;
    using System.Threading;
    using System.Threading.Tasks;
    using Loupedeck.AgentCockpitPlugin;

    /// <summary>Toggle dictation: click to listen, click again to transcribe and paste.</summary>
    public class VoiceCommand : PluginDynamicCommand
    {
        private static readonly Object Gate = new();
        private static Boolean _listening;
        private static DateTimeOffset _lastToggle = DateTimeOffset.MinValue;

        public VoiceCommand()
            : base("Voice", "Start dictation; press again to transcribe and paste", "Cursor · Agent Cockpit")
        {
        }

        protected override void RunCommand(String actionParameter)
        {
            Task.Run(this.Toggle);
        }

        protected override String GetCommandDisplayName(String actionParameter, PluginImageSize imageSize) =>
            String.Empty;

        protected override BitmapImage GetCommandImage(String actionParameter, PluginImageSize imageSize)
        {
            Boolean listening;
            lock (Gate)
            {
                listening = _listening;
            }

            return CockpitTiles.RenderDeckTile(
                imageSize,
                CockpitTiles.DeckIcon.Mic,
                listening ? "Stop" : "Voice",
                background: listening ? CockpitTiles.Error : CockpitTiles.Deck);
        }

        private void Toggle()
        {
            lock (Gate)
            {
                if ((DateTimeOffset.UtcNow - _lastToggle).TotalMilliseconds < 600)
                {
                    return;
                }

                _lastToggle = DateTimeOffset.UtcNow;
                _listening = !_listening;
            }

            this.ActionImageChanged();

            try
            {
                Boolean listening;
                lock (Gate)
                {
                    listening = _listening;
                }

                if (listening)
                {
                    VoiceDictation.Start();
                }
                else
                {
                    VoiceDictation.Stop();
                }
            }
            catch (Exception ex)
            {
                PluginLog.Warning($"[voice] toggle failed: {ex.Message}");
                lock (Gate)
                {
                    _listening = false;
                }

                this.ActionImageChanged();
            }
        }
    }

    internal static class VoiceDictation
    {
        private const String WisprApp = "/Applications/Wispr Flow.app";

        public static void Start()
        {
            KeystrokeSender.OpenComposerTarget(ComposerTarget.Agent);
            if (WisprInstalled())
            {
                var cold = !WisprRunning();
                OpenWispr("wispr-flow://start-hands-free");
                if (cold)
                {
                    Thread.Sleep(1400);
                    OpenWispr("wispr-flow://start-hands-free");
                }

                return;
            }

            ToggleCursorDictation();
        }

        public static void Stop()
        {
            if (WisprInstalled())
            {
                OpenWispr("wispr-flow://stop-hands-free");
                return;
            }

            ToggleCursorDictation();
        }

        private static Boolean WisprInstalled() => Directory.Exists(WisprApp);

        private static Boolean WisprRunning()
        {
            try
            {
                return Process.GetProcessesByName("Wispr Flow").Length > 0;
            }
            catch
            {
                return false;
            }
        }

        private static void OpenWispr(String url)
        {
            var psi = new ProcessStartInfo
            {
                FileName = "/usr/bin/open",
                ArgumentList = { "-g", url },
                UseShellExecute = false,
                CreateNoWindow = true,
            };
            using var process = Process.Start(psi);
            process?.WaitForExit(4000);
        }

        private static void ToggleCursorDictation()
        {
            KeystrokeSender.SendSequence(new[]
            {
                new Keystroke { Key = "space", Modifiers = new[] { "command", "shift" } },
            });
        }
    }
}
