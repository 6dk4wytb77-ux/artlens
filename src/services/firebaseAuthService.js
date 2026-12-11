import { connectFirebase } from "../firebase/firebaseClient.js";

const FIREBASE_SDK_VERSION = "13.5.0";
let authBundlePromise;

async function getAuthBundle() {
  if (!authBundlePromise) {
    authBundlePromise = Promise.all([
      connectFirebase(),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`)
    ]).then(([app, authSdk]) => ({
      auth: authSdk.getAuth(app),
      GoogleAuthProvider: authSdk.GoogleAuthProvider,
      signInWithPopup: authSdk.signInWithPopup,
      signOut: authSdk.signOut,
      onAuthStateChanged: authSdk.onAuthStateChanged
    })).catch((error) => {
      authBundlePromise = null;
      throw error;
    });
  }
  return authBundlePromise;
}

export function createFirebaseAuthService() {
  return {
    async getCurrentUser() {
      const { auth } = await getAuthBundle();
      await auth.authStateReady();
      return auth.currentUser;
    },

    async onAuthStateChanged(callback, onError) {
      const { auth, onAuthStateChanged } = await getAuthBundle();
      return onAuthStateChanged(auth, callback, onError);
    },

    async signInWithGoogle() {
      const { auth, GoogleAuthProvider, signInWithPopup } = await getAuthBundle();
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);
      return result.user;
    },

    async signOut() {
      const { auth, signOut } = await getAuthBundle();
      await signOut(auth);
    }
  };
}

export function getGoogleAuthErrorMessage(error) {
  const code = error?.code || "";
  if (code === "auth/popup-closed-by-user") return "你已關閉 Google 登入視窗。需要登入時，請再按一次按鈕。";
  if (code === "auth/cancelled-popup-request") return "Google 登入視窗已取消，請再試一次。";
  if (code === "auth/popup-blocked") return "瀏覽器封鎖了登入視窗，請允許此網站開啟彈出視窗後重試。";
  if (code === "auth/unauthorized-domain") return "此網站網域尚未加入 Firebase Authentication 授權網域。";
  if (code === "auth/operation-not-allowed") return "Firebase 專案尚未啟用 Google 登入提供者。";
  if (code === "auth/network-request-failed") return "網路連線失敗，請確認網路後重試。";
  return "Google 登入暫時失敗，請稍後再試。";
}
