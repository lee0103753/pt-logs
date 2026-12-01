/**
 * Firebase 프로젝트 설정 파일
 * [확인 필요] 실제 Firebase 프로젝트 생성 후 아래 값을 교체하세요.
 * 기본값(플레이스홀더) 상태에서는 브라우저 로컬 데모 모드로 동작합니다.
 */
export const FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY_확인_필요",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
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
