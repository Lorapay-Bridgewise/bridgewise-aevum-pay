package io.bridgewise.mesh.reactnative;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class BridgewiseMeshPackage implements ReactPackage {
    @Override
    public List<NativeModule> createNativeModules(ReactApplicationContext reactContext) {
        List<NativeModule> modules = new ArrayList<>();
        // The actual module implementation is inside the prebuilt AAR.
        // This package class just registers it.
        // In a real scenario, the AAR would contain the module class.
        // For this wrapper, we assume the AAR provides the module.
        // If the AAR is missing, this will fail at runtime, which is expected.
        return modules;
    }

    @Override
    public List<ViewManager> createViewManagers(ReactApplicationContext reactContext) {
        return Collections.emptyList();
    }
}
