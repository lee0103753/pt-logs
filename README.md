# PT 회원 운동 기록 웹앱 (Firebase Spark 무료 요금제 + GitHub Pages)

PRD(`PT_회원_운동기록_웹앱_PRD_수정본.md`)를 기준으로 제작하고, **Firebase Spark(무료) 요금제**와 **GitHub Pages**에서 Cloud Functions 없이 동작하도록 구성한 플랫 디자인 웹앱입니다.

## 폴더 구조

```text
PT_logs/
├─ public/
│  ├─ index.html                 # 메인: 회원용 / 강사용 통합 로그인
│  ├─ css/main.css
│  ├─ js/main.js
│  ├─ assets/
│  │  ├─ css/common.css          # 공통 플랫 디자인 토큰 (그라데이션·그림자 없음)
│  │  └─ js/
│  │     ├─ firebase-config.js   # Firebase 프로젝트 설정 (pt-logs)
│  │     └─ auth-guard.js        # Firebase Auth + Firestore 기반 인증·권한 가드
│  ├─ member/                    # 회원용 (모바일 우선)
│  │  ├─ index.html
│  │  ├─ css/member.css
│  │  └─ js/member.js
│  └─ trainer/                   # 강사용 (PC 우선)
│     ├─ index.html
│     ├─ css/trainer.css
│     └─ js/trainer.js
├─ firestore.rules               # Firestore 보안 규칙 (UID·역할 기반 엄격 검증)
├─ firestore.indexes.json        # Firestore 인덱스
└─ firebase.json                 # Firebase Hosting / Firestore 설정
```

## Firebase 콘솔 설정 방법 (Spark 무료 요금제)

1. **Authentication 로그인 방법 활성화**
   - Firebase Console → **Authentication** → **Sign-in method**
   - **Google** 사용 설정 (트레이너 로그인용)
   - **이메일/비밀번호** 사용 설정 (회원 접속 코드 인증용)
2. **승인 도메인 추가 (GitHub Pages 필수)**
   - Authentication → **Settings** → **승인된 도메인** → `도메인 추가`
   - `lee0103753.github.io` 추가
3. **Firestore 데이터베이스 및 보안 규칙 적용**
   - **Firestore Database** → **규칙(Rules)** 탭에 `firestore.rules` 파일 내용 전체를 복사·붙여넣기 후 **게시**
4. **트레이너 관리자 계정 등록**
   - 먼저 웹앱에서 강사용 Google 로그인을 1회 시도하면 오류 메시지에 본인의 `UID`가 표시됩니다. (또는 Authentication → Users에서 확인)
   - Firestore Database → 데이터 → `+ 컬렉션 시작`:
     - 컬렉션 ID: `trainers`
     - 문서 ID: `본인의_UID`
     - 필드: `name` (string), `email` (string), `active` (boolean: `true`)

## 무료 요금제(Spark) 제약 안내

- **기존 회원 코드 재발급 / 강제 세션 만료**: Firebase Admin SDK(Cloud Functions, Blaze 유료 요금제 필요) 없이 클라이언트에서는 기존 계정의 비밀번호를 바꿀 수 없습니다. 대신 트레이너 화면에서 해당 회원을 **비활성화**하면 Firestore 보안 규칙에 의해 즉시 접근이 차단되며, 새 코드를 발급하려면 신규 회원으로 등록해 주세요.
