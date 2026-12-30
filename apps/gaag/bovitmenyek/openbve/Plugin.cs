// Ga-Ag openBVE-híd. openBVE vonat-bővítmény: minden képkockán ő kezeli a kart (gyors helyi vezérlő),
// a Ga-Ag (Claude) pedig helyi HTTP-n át irányít: célsebesség, indulás, megállás, vészfék, átadás.
// Csak 127.0.0.1-en figyel. Közkincs openBVE API-ra épül; ez a fájl GPL-3.0 (WoGA).
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using OpenBveApi.Runtime;

namespace Gaag.Obve
{
    public class Plugin : IRuntime
    {
        public const int Port = 47800;
        readonly object gate = new object();
        readonly Controller ctl = new Controller();
        TcpListener listener;
        Thread thread;
        volatile bool running;
        OpenDoorsDelegate openDoors;
        CloseDoorsDelegate closeDoors;

        public bool Load(LoadProperties p)
        {
            openDoors = p.OpenDoors;
            closeDoors = p.CloseDoors;
            p.AISupport = AISupport.None;
            try
            {
                listener = new TcpListener(IPAddress.Loopback, Port);
                listener.Start();
            }
            catch (Exception e)
            {
                p.FailureReason = "Ga-Ag: a " + Port + "-es port foglalt (" + e.Message + ")";
                return false;
            }
            running = true;
            thread = new Thread(Serve) { IsBackground = true, Name = "Ga-Ag" };
            thread.Start();
            return true;
        }

        public void Unload()
        {
            running = false;
            try { listener?.Stop(); } catch { }
        }

        public void SetVehicleSpecs(VehicleSpecs s) { lock (gate) ctl.Specs(s.PowerNotches, s.BrakeNotches, s.Cars); }
        public void Initialize(InitializationModes mode) { }

        public void Elapse(ElapseData d)
        {
            lock (gate)
            {
                var st = new List<StationInfo>();
                foreach (var s in d.Stations)
                    st.Add(new StationInfo { Name = s.Name, Stop = s.StopPosition, Fwd = s.ForwardTolerance, Back = s.BackwardTolerance, Departure = s.DepartureTime, StopTime = s.StopTime, Left = s.OpenLeftDoors, Right = s.OpenRightDoors, Stops = s.PlayerStops() });
                var pre = d.PrecedingVehicle;
                var o = ctl.Step(d.TotalTime.Seconds, d.Vehicle.Location, d.Vehicle.Speed.MetersPerSecond,
                    pre == null ? double.PositiveInfinity : pre.Distance, st);
                if (o.Active)
                {
                    d.Handles.Reverser = o.Reverser;
                    d.Handles.PowerNotch = o.Power;
                    d.Handles.BrakeNotch = o.Brake;
                }
                if (o.OpenLeft || o.OpenRight) openDoors?.Invoke(o.OpenLeft, o.OpenRight);
                if (o.Close) closeDoors?.Invoke(true, true);
                if (o.Active) d.DebugMessage = "Ga-Ag: " + o.Phase;
            }
        }

        public void SetReverser(int r) { lock (gate) ctl.HumanTouched(); }
        public void SetPower(int n) { lock (gate) ctl.HumanTouched(); }
        public void SetBrake(int n) { lock (gate) ctl.HumanTouched(); }
        public void KeyDown(VirtualKeys key) { }
        public void KeyUp(VirtualKeys key) { }
        public void HornBlow(HornTypes type) { }
        public void DoorChange(DoorStates oldState, DoorStates newState) { lock (gate) ctl.Doors((int)newState); }

        public void SetSignal(SignalData[] data)
        {
            lock (gate)
            {
                var a = new List<SignalInfo>();
                foreach (var s in data) a.Add(new SignalInfo { Aspect = s.Aspect, Distance = s.Distance });
                ctl.Signals(a);
            }
        }

        public void SetBeacon(BeaconData data) { }
        public void PerformAI(AIData data) { }

        // --- Helyi HTTP (csak 127.0.0.1): GET /allapot, POST /parancs (JSON: {"cmd":"...","kmh":80}) ---
        void Serve()
        {
            while (running)
            {
                TcpClient c;
                try { c = listener.AcceptTcpClient(); } catch { return; }
                try { using (c) Handle(c); } catch { }
            }
        }

        void Handle(TcpClient c)
        {
            c.ReceiveTimeout = 3000;
            var ns = c.GetStream();
            var r = new StreamReader(ns, Encoding.UTF8);
            var first = r.ReadLine() ?? "";
            int len = 0;
            string line;
            while (!string.IsNullOrEmpty(line = r.ReadLine()))
                if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) int.TryParse(line.Substring(15).Trim(), out len);
            var body = new char[Math.Min(len, 4096)];
            int got = 0;
            while (got < body.Length) { int n = r.Read(body, got, body.Length - got); if (n <= 0) break; got += n; }
            var parts = first.Split(' ');
            string status = "200 OK", resp;
            if (parts.Length < 2) { status = "400 Bad Request"; resp = "{\"error\":\"bad request\"}"; }
            else if (parts[0] == "OPTIONS") resp = "";
            else if (parts[0] == "GET" && parts[1] == "/allapot") { lock (gate) resp = ctl.StateJson(); }
            else if (parts[0] == "POST" && parts[1] == "/parancs") { lock (gate) resp = ctl.Command(new string(body, 0, got)); }
            else { status = "404 Not Found"; resp = "{\"error\":\"not found\"}"; }
            var bytes = Encoding.UTF8.GetBytes(resp);
            var head = "HTTP/1.1 " + status + "\r\nContent-Type: application/json; charset=utf-8\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: content-type\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nConnection: close\r\nContent-Length: " + bytes.Length + "\r\n\r\n";
            var hb = Encoding.ASCII.GetBytes(head);
            ns.Write(hb, 0, hb.Length);
            ns.Write(bytes, 0, bytes.Length);
        }
    }
}
