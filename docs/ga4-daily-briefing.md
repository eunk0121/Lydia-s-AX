# Lydia's AX GA4 데일리 브리핑 (로컬 CLI 자동화)

매일 오전 9시(KST)에 전일 GA4 데이터를 조회해 `agy`(Gemini) CLI로 브리핑을 요약하고, 연결된 `claude` CLI의 Slack MCP로 본인 Slack DM에 자동 발송하는 스크립트입니다.

- 별도 AI API 키·결제 없음 (`agy` / `claude` CLI 사용)
- 별도 Slack 봇 앱 생성 없음 (`claude`에 연결된 Slack MCP 사용)
- 외부 npm 패키지 의존성 없음 (Node.js 내장 `crypto` + `fetch`로 GA4 Data API 직접 호출)

## 1. GA4 조회용 서비스 계정 JSON 키 발급 (1회, 약 2분)

1. [Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트 생성(또는 기존 프로젝트 선택) 후 **Google Analytics Data API** 활성화
2. **IAM 및 관리자 → 서비스 계정 → 서비스 계정 만들기** (예: `lydias-ax-ga4-reader`)
3. 생성된 서비스 계정 클릭 → **키 → 키 추가 → 새 키 만들기 → JSON** 다운로드
4. 다운로드한 JSON 파일을 아래 경로에 저장:
   ```bash
   mkdir -p ~/.config/lydias-ax
   mv ~/Downloads/<다운로드한파일>.json ~/.config/lydias-ax/ga4-sa.json
   chmod 600 ~/.config/lydias-ax/ga4-sa.json
   ```
5. JSON 파일 안의 `client_email`(예: `lydias-ax-ga4-reader@....iam.gserviceaccount.com`)을 복사해
   **GA4 → 관리(⚙️) → 속성 액세스 관리 → 사용자 추가 → 역할: 뷰어**로 추가

## 2. GA4 속성 ID 입력

1. **GA4 → 관리(⚙️) → 속성 세부정보** 우측 상단의 **속성 ID**(숫자 9자리) 확인
2. `~/.config/lydias-ax/ga4-briefing.env` 파일의 `GA4_PROPERTY_ID=` 뒤에 입력:
   ```env
   GA4_PROPERTY_ID=123456789
   GA4_SERVICE_ACCOUNT_JSON_PATH=/Users/lydialee/.config/lydias-ax/ga4-sa.json
   SLACK_DM_CHANNEL_ID=D05NS4LF86R
   ```

## 3. 수동 테스트

```bash
# 1) 목업 데이터로 브리핑 포맷만 미리보기 (Slack 발송 안 함)
node ~/.config/lydias-ax/ga4-daily-briefing.mjs --mock --dry-run

# 2) 실제 GA4 데이터 조회 + 미리보기 (Slack 발송 안 함)
node ~/.config/lydias-ax/ga4-daily-briefing.mjs --dry-run

# 3) 실제 Slack DM 즉시 발송 테스트
node ~/.config/lydias-ax/ga4-daily-briefing.mjs
```

## 4. 매일 오전 9시 자동 실행 (`launchd`)

- plist 경로: `~/Library/LaunchAgents/com.lydias-ax.ga4-daily-briefing.plist`
- 실행 로그: `~/.config/lydias-ax/logs/briefing.log`
- 상태 확인 / 재등록:
  ```bash
  launchctl list | grep lydias-ax
  launchctl unload ~/Library/LaunchAgents/com.lydias-ax.ga4-daily-briefing.plist
  launchctl load ~/Library/LaunchAgents/com.lydias-ax.ga4-daily-briefing.plist
  ```
