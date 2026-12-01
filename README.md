# PT 회원 운동 기록 웹앱

PRD(`PT_회원_운동기록_웹앱_PRD_수정본.md`)를 기준으로 제작한 **메인 / 회원용 / 강사용** 3단 분리 구조의 플랫 디자인 웹앱입니다.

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
│  │     ├─ firebase-config.js   # Firebase 프로젝트 설정 [확인 필요]
│  │     └─ auth-guard.js        # 인증·권한 가드 및 데모/Firebase API
│  ├─ member/                    # 회원용 (모바일 우선)
│  │  ├─ index.html
│  │  ├─ css/member.css
│  │  └─ js/member.js
│  └─ trainer/                   # 강사용 (PC 우선)
│     ├─ index.html
│     ├─ css/trainer.css
│     └─ js/trainer.js
├─ functions/
│  ├─ index.js                   # Cloud Functions (코드 검증·회원 관리·기록 저장)
│  ├─ package.json
│  └─ .env.example
├─ firestore.rules               # Firestore 보안 규칙
├─ firestore.indexes.json        # Firestore 인덱스
└─ firebase.json                 # Hosting(/, /member/, /trainer/), Firestore, Functions 설정
```

## 1. 바로 미리보기 (로컬 데모 모드)

`public/assets/js/firebase-config.js`에 실제 Firebase 키가 입력되지 않은 상태에서는 **로컬 데모 모드**로 자동 실행됩니다. (ES Module을 사용하므로 로컬 웹 서버로 실행하세요.)

```bash
# Node.js가 설치되어 있다면:
npx serve public
```

- **회원용 테스트 코드**: `DEMO2026PT01` (또는 `DEMO2026PT02`)
- **강사용 테스트**: `강사용` 탭 → `Google로 로그인` 클릭 시 데모 트레이너로 로그인됩니다.

## 2. 실제 Firebase 연결 및 배포 순서

1. **Firebase 프로젝트 생성** (Firebase Console)
   - Authentication → 로그인 방법에서 **Google** 활성화
   - Cloud Firestore 데이터베이스 생성 (리전: `asia-northeast3` 서울 권장)
   - Cloud Functions 배포를 위해 **Blaze 요금제** 연결 필요 (예산 알림 설정 권장)
2. **프런트엔드 설정**
   - `public/assets/js/firebase-config.js`의 `FIREBASE_CONFIG` 값을 실제 프로젝트 값으로 교체
3. **서버 비밀키 설정**
   - `functions/.env.example`을 복사해 `functions/.env` 생성 후 `CODE_HMAC_SECRET`에 무작위 비밀키 입력
4. **패키지 설치 및 배포**
   ```bash
   cd functions && npm install && cd ..
   firebase login
   firebase use --add
   firebase deploy
   ```
5. **승인 트레이너 등록 [확인 필요]**
   - 트레이너가 Google 로그인을 1회 시도하거나 Firebase Auth에서 확인한 `UID`로 Firestore `trainers/{uid}` 문서를 생성합니다:
     - `name`: `"트레이너 이름"`
     - `email`: `"trainer@example.com"`
     - `active`: `true`
     - `createdAt`: (Timestamp)

## 확인 필요 사항 (운영 정책)

- `[확인 필요]` 실제 Firebase 프로젝트 설정값 (`public/assets/js/firebase-config.js`)
- `[확인 필요]` 사전 승인할 트레이너 UID 및 이메일 목록 (`trainers/{uid}`)
- `[확인 필요]` 회원 접속 코드 만료 기간 (`functions/index.js`의 `expiresAt` 현재 `null`)
- `[확인 필요]` 개인정보 보유 기간 및 삭제 정책 (`public/index.html` 하단 고지 문구)
