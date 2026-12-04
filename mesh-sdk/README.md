# Bridgewise Mesh SDK for React Native

The Android wallet depends on `@bridgewise/mesh-react-native`, the React Native binding for the
Bridgewise Mesh SDK. This directory holds what the app needs to build:

```
mesh-sdk/
  react-native/            the open TypeScript binding (src/index.ts, native.ts, bytes.ts)
    android/build.gradle   the Android library module, autolinked into the app
  prebuilt/
    mesh-sdk-0.3.0.aar     the compiled, obfuscated SDK (the BLE mesh engine and the RN bridge)
```

## Why a prebuilt AAR

The mesh engine (Bluetooth LE transport, the wire protocol, envelope encryption and routing) is
proprietary Bridgewise software. It is shipped as a compiled Android archive with R8 obfuscation
applied, not as source, so the app builds and runs with real offline mesh relay while the
implementation stays private.

Inside the archive only the names an app or the manifest refers to keep their names:
`io.bridgewise.mesh.BridgewiseMesh`, `MeshConfig`, `MeshRelayService`, and the React Native bridge
`io.bridgewise.mesh.reactnative.BridgewiseMeshPackage` and `BridgewiseMeshModule`. Everything else
is renamed by R8.

## Building the app

Nothing extra to install. The module's `build.gradle` picks up the AAR from `prebuilt/`:

```bash
git clone --recursive https://github.com/Lorapay-Bridgewise/bridgewise-aevum-pay
cd bridgewise-aevum-pay/app
npm install
npx react-native run-android
```

If the AAR is missing the build stops with a clear message ("no prebuilt AAR found").

## What the TypeScript binding is

`react-native/src/` is the same binding as the public SDK: type definitions, base64 helpers, and
calls into the native module (`NativeModules.BridgewiseMesh`). It holds no protocol or
cryptographic logic.

## Rebuilding the AAR

Bridgewise rebuilds it from the private source repository and replaces the file here. The release
build enables `minifyEnabled` with keep rules for the classes named above, and pins the React
Native version the app uses.

## Licence

The prebuilt AAR is proprietary Bridgewise software, provided only for use with this application.
The TypeScript binding is MIT, like the rest of this repository.
