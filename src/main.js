import { createApp } from "./app.js";
import { connectFirebase } from "./firebase/firebaseClient.js";

const root = document.querySelector("#app");
if (root) {
  const app = createApp(root);
  app.start().then(() => {
    connectFirebase()
      .then((firebaseApp) => app.setFirebaseStatus({ state: "ready", projectId: firebaseApp.options.projectId }))
      .catch(() => app.setFirebaseStatus({ state: "error" }));
  });
}
