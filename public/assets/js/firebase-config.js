/**
 * Firebase 프로젝트 설정 파일
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBq7DY-m7seeavxftnBJtF7F1nKqnZMDH8",
  authDomain: "pt-logs.firebaseapp.com",
  projectId: "pt-logs",
  storageBucket: "pt-logs.firebasestorage.app",
  messagingSenderId: "834426098174",
  appId: "1:834426098174:web:b8f390eb80a3c4468730af"
};

/**
 * Cloud Functions 리전 설정 (서울 리전 권장)
 */
export const FUNCTIONS_REGION = "asia-northeast3";

/**
 * 실제 Firebase 설정이 입력되었는지 확인
 */
export function isFirebaseConfigured() {
  return (
    Boolean(FIREBASE_CONFIG.apiKey) &&
    !FIREBASE_CONFIG.apiKey.includes("YOUR_API_KEY") &&
    !FIREBASE_CONFIG.projectId.includes("YOUR_PROJECT_ID")
  );
}
