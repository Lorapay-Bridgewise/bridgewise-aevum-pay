// Autolinking: the app's build includes android/ and registers BridgewiseMeshPackage.
module.exports = {
  dependency: {
    platforms: {
      android: {
        sourceDir: './android',
        packageImportPath: 'import io.bridgewise.mesh.reactnative.BridgewiseMeshPackage;',
        packageInstance: 'new BridgewiseMeshPackage()',
      },
      ios: null,
    },
  },
};
