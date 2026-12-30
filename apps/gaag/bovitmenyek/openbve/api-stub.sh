#!/usr/bin/env bash
# Fordítási referencia: OpenBveApi.dll az openBVE (közkincs) forrásának Runtime-fájljaiból, a többi típus csonkként.
# Csak fordításhoz kell; futáskor a telepített openBVE saját OpenBveApi.dll-je töltődik be (nem erős nevű szerelvény).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
ref="${OPENBVE_REF:-master}"
w="$(mktemp -d)"
base="https://raw.githubusercontent.com/leezer3/OpenBVE/$ref/source/OpenBveApi/Runtime"
for f in Runtime.cs Route/Station.cs Route/SignalData.cs Route/BeaconData.cs Train/ElapseData.cs Train/Handles.cs Train/VehicleState.cs \
  Train/VehicleSpecs.cs Train/DoorStates.cs Train/DoorInterlockStates.cs Train/BrakeTypes.cs Train/HornTypes.cs Train/InitializationModes.cs \
  Train/AIData.cs Train/AIResponse.cs Train/AISupport.cs Train/PreceedingVehicleState.cs System/LoadProperties.cs System/Speed.cs \
  System/Time.cs System/VirtualKeys.cs System/SoundHandle.cs System/CameraViewMode.cs; do
  curl -sfL "$base/$f" -o "$w/$(basename "$f")"
done
cat > "$w/Stubs.cs" <<'CS'
namespace OpenBveApi.Colors { public enum MessageColor { None, Black, Gray, White, Red, Orange, Green, Blue, Magenta } }
namespace OpenBveApi.Input { public enum Key { Unknown } }
namespace OpenBveApi.Interface { public static class Translations { public enum Command { None } } }
namespace OpenBveApi.Routes { public class TrackFollower { public double TrackPosition, CurveRadius, CurveCant, Pitch, AdhesionMultiplier; public int RainIntensity; } }
CS
cat > "$w/OpenBveApi.csproj" <<'XML'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup><TargetFramework>net48</TargetFramework><AssemblyName>OpenBveApi</AssemblyName><LangVersion>latest</LangVersion><Nullable>disable</Nullable><ImplicitUsings>disable</ImplicitUsings></PropertyGroup>
  <ItemGroup><PackageReference Include="Microsoft.NETFramework.ReferenceAssemblies" Version="1.0.3" PrivateAssets="all" /><Reference Include="System.Runtime.Serialization" /></ItemGroup>
</Project>
XML
dotnet build "$w/OpenBveApi.csproj" -c Release -o "$w/out" >/dev/null
mkdir -p "$here/lib"
cp "$w/out/OpenBveApi.dll" "$here/lib/OpenBveApi.dll"
echo "lib/OpenBveApi.dll kész ($ref)"
