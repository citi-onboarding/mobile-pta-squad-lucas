// three.js tracks the geometries it uploads with FinalizationRegistry and
// WeakRef, only to forget them once collected. Hermes has no
// FinalizationRegistry (and older ones no WeakRef): without them the renderer
// cannot start. These stand-ins never run the cleanup; the scene keeps a fixed
// set of geometries, so nothing piles up.
const scope = globalThis as unknown as {
  FinalizationRegistry?: unknown;
  WeakRef?: unknown;
};

if (typeof scope.FinalizationRegistry === "undefined") {
  scope.FinalizationRegistry = class {
    register() {}
    unregister() {
      return false;
    }
  };
}

if (typeof scope.WeakRef === "undefined") {
  scope.WeakRef = class<V extends object> {
    constructor(private readonly target: V) {}
    deref() {
      return this.target;
    }
  };
}

export {};
