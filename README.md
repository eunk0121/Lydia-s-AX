# Lydia's AX

**AI를 업무에 도입하려는 실무자를 위한 AX 칼럼 · 가이드 · 일상 블로그**

- **사이트**: https://lydia-s-ax.vercel.app
- **배포**: `main` 브랜치 push 시 Vercel 자동 배포
- **글 작성 도구**: [LB auto](https://github.com/eunk0121/lb-auto) (로컬 전용, 생성·편집·저장)

## ㅁ 로컬 실행

```sh
pnpm install
pnpm dev            # http://localhost:3000
pnpm run lint:ci    # 린트
pnpm build          # 린트 자동 수정 후 프로덕션 빌드
```

- **권장 환경**: Node.js LTS, `package.json`의 `packageManager`에 지정된 pnpm

## ㅁ 글 작성

- **위치**: `posts/<slug>.md` (파일명이 주소), 소개·추천 링크 페이지는 `posts/_pages/`
- **이미지**: `public/images/` (글 썸네일은 `public/images/posts/<slug>.jpg`)
- **요약 구분**: 본문에 `<!--more-->`를 넣으면 그 앞까지가 목록 요약

```yaml
---
title: 글 제목
date: '2026-12-18 09:00:00'
thumbnail: /images/posts/<slug>.jpg # 없으면 config.yml의 background
categories:
  - 칼럼 # 칼럼 · 가이드 · 일상
tags:
  - AX
showComments: false
status: draft # 아래 표 참고
---
```

| status      | 운영 사이트                                    | 목록·RSS·사이트맵 | 검색엔진 |
| ----------- | ---------------------------------------------- | ----------------- | -------- |
| `published` | 공개                                           | 포함              | 색인     |
| `unlisted`  | 링크로만 접근                                  | 제외              | 비색인   |
| `draft`     | 비노출 (로컬·`ALLOW_DRAFTS=true`에서만 표시)   | 제외              | 비색인   |
| `hidden`    | 비노출 (로컬 + `ALLOW_HIDDEN=true`에서만 표시) | 제외              | 비색인   |

## ㅁ 설정

- **사이트 정보·메뉴·소셜 링크**: [config.yml](./config.yml)
- **UI 문구(한국어)**: `src/services/config/locales/ko.ts`

## ㅁ 라이선스

- **라이선스**: [AGPL-3.0](./LICENSE)
- **출처 고지**: 오픈소스 블로그 엔진 SuzuBlog(© ZL Asica, AGPL-3.0)를 수정한 저장소
  - AGPL 조건상 수정 사실과 원 라이선스 고지는 유지 필요
