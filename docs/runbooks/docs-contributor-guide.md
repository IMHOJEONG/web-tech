# Docs Contributor Guide

## Purpose

이 문서는 비공개 `IMHOJEONG/heap-forge-content`에서 `apps/docs` 블로그의 초안·발행 원문을 작성할 때 따라야 하는 기준이다. 공개 `web-tech`는 앱 코드·합성 검사·정제 운영 문서의 저장소이며 새 글 원문의 작성 위치가 아니다. 2026-11-20의 지침 변경은 전용 PR로 검토하며 main 반영·게시·운영 검증과 구분한다.

핵심 목표:

- 글 위치와 라우팅 규칙을 혼동하지 않는다.
- 글의 한 문단만 읽어도 어떤 조건에서 나온 결론인지 알고, 그 근거를 직접 확인할 수 있게 쓴다.
- published 문서는 카드/검색/상세에 필요한 editorial metadata를 항상 갖춘다.
- publish 전에 로컬 검증으로 실수를 최대한 빨리 잡는다.

## Content Placement

새 초안·발행 원문과 글 전용 자산은 비공개 콘텐츠 저장소의 다음 위치에서 관리한다. 초안 전용 `drafts/` 디렉터리를 새로 만들지 않고 상태를 frontmatter로 구분한다.

| 비공개 저장소 경로                  | 역할                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| `category/be/node-js/<slug>.mdx` 등 | 주제별 초안·발행 원문. 기존 taxonomy와 canonical 경로를 유지                                |
| `data/v8/`, `data/shadcn/` 등       | 기존 경로를 유지하는 콘텐츠. 새 분류가 필요한 글은 `category/` 우선                         |
| `public/<topic>/<slug>/` 등         | 글 전용 이미지·도식·필요한 라이선스. 검수된 published 글이 참조하는 자산만 발행 입력에 포함 |

공개 코드의 `apps/docs/data`·`category`에 실제 초안을 복사하거나 새 글 이미지를 `apps/docs/public`에 넣지 않는다. 테스트에는 합성 문서를 사용한다. 기존 공개 원문·초안·stash는 별도 이전·삭제 승인 전 보존하고 과거 이력도 재작성하지 않는다.

기본 원칙:

- `frontmatter.slug`는 문서 메타데이터이며 실제 canonical route는 구조화된 파일 경로를 우선한다. 제목·상태를 바꾼다고 파일 위치까지 자동 변경하지 않는다.
- published 문서는 가능한 한 실제 채널 의미가 드러나는 폴더에 둔다.
- 초안과 발행본의 작성 원본은 모두 비공개 Git에 둔다. NAS는 기존 글의 수동 이전 대상이며 신규 초안의 기본 저장소가 아니다.
- 운영은 승인된 콘텐츠 SHA의 빌드 스냅샷을 사용한다. 비공개 push·원격 API 변경만으로 새 글이 게시되지는 않는다.

## Naming Rules

### Slug

- `slug`는 lowercase kebab-case만 허용한다.
- 공백, 대문자, `_`, `/`는 허용하지 않는다.
- 예: `rendering-pipeline`, `drawer-aria-error`

### Topic Label

- `topicLabel`은 카드/상세 상단에서 쓰이는 짧은 분류 라벨이다.
- 1~2단어 수준의 짧은 표현을 권장한다.
- 예: `WEB`, `ACCESSIBILITY`, `RUNTIME`, `MOBILE`

### Tags

- `tags`는 검색/추천/후속 taxonomy 확장용 메타다.
- 2~5개 정도의 짧은 키워드를 권장한다.
- 예: `rendering`, `browser`, `aria`

## Required Frontmatter For Published Content

published 문서는 아래 필드를 모두 명시한다.

```md
---
title: "Rendering Pipeline"
slug: "rendering-pipeline"
summary: "브라우저 렌더링 파이프라인을 단계별로 정리한다."
date: "2026-08-08"
updatedAt: "2026-08-08"
thumbnail: "/web/rendering-pipeline/hero.webp"
authorName: "HoJeong Im"
authorRole: "Web Engineer"
readMinutes: 7
topicLabel: "WEB"
tags:
  - rendering
  - browser
status: "published"
---
```

필수 기준:

- `title`
- `slug`
- `summary`
- `date`
- `updatedAt`
- `authorName`
- `authorRole`
- `readMinutes`
- `topicLabel`
- `status: published`

권장 기준:

- `thumbnail`
- `tags`

추가 규칙:

- `readMinutes`는 양의 정수만 허용한다.
- `date`, `updatedAt`은 날짜로 파싱 가능한 문자열이어야 한다.
- `status`는 `draft`, `published`, `archived`만 허용한다.

## Draft Content Rules

비공개 콘텐츠 저장소에서 초안은 아래처럼 시작할 수 있다. 다음 예시는 작성 형식이며 실제 새 글을 만들거나 게시하라는 명령이 아니다.

```md
---
title: "OS Scheduling Notes"
slug: "os-scheduling-notes"
status: "draft"
---
```

단, 초안이라도 아래는 지키는 편이 좋다.

- `title`
- `slug`
- `status`

초안이 published로 올라가기 전에는 published 필수 메타를 모두 채운다.

비공개 초안의 수정 이력은 Git으로 관리할 수 있다. 다만 `git add .`·`git push --all`로 다른 변경을 포함하지 않고 사용자에게 요청받은 저장소·파일만 커밋·푸시한다. 비공개 커밋은 공개 검수나 게시 승인이 아니므로 이 단계에서 release lock·게시 검수 해시를 자동 갱신하지 않는다.

게시 순서는 사람 검수·명시적 게시 승인 → `published` 전환과 원문/참조 자산의 검수 해시 등록 → 비공개 콘텐츠 커밋 → 검증된 SHA의 release lock PR → 사람 병합 → 배포·공개 URL/사이트맵 확인이다. [발행 준비 절차](docs-private-git-content.md#초안의-기본-작성-위치)와 [합성/인증 CI 경계](docs-private-content-ci.md)를 따른다. lock PR 자동화는 별도 미푸시 작업이므로 이 지침 PR에 포함하거나 이미 활성화됐다고 안내하지 않는다.

비공개 Git에도 비밀값·실제 API 응답·원시 로그·HAR/pcap·원본 캡처·녹화본·DB dump는 넣지 않는다. 필요한 공개 도식·검증 요약은 원시 자료와 분리하고 별도 검수한다.

### 저장소 밖 초안의 로컬 미리보기

초안과 원고는 비공개 `heap-forge-content` 폴더에서 작성하고 그 폴더의 `AGENTS.md`를 먼저 확인한다. 공개 앱 checkout으로 원문을 복사하지 않는다. 콘텐츠 폴더 아래의 `category/...` 또는 `data/...` 구조를 유지하고 개발 서버에만 절대 경로를 전달한다.

```sh
DOCS_LOCAL_DRAFT_ROOT="$DRAFT_CONTENT_ROOT" \
pnpm --filter docs dev --hostname 127.0.0.1
```

`/ko/preview/category/...` 또는 `/ko/preview/data/...`에서 확인한다. `DRAFT_CONTENT_ROOT`는 실제 콘텐츠 폴더의 절대 경로이며 이 값을 공개 로그·문서·채팅에 기록하지 않는다. 서버를 다시 실행할 때 경로를 다시 전달한다. 설정이 없으면 기존 콘텐츠 root 해석을 유지하고 상대 경로는 오류로 중단한다.

이 설정은 development의 draft 미리보기에만 적용된다. production·test에서는 root를 해석하기 전에 미리보기를 거부한다. published·archived·경로 순회·심볼릭 링크 파일은 허용하지 않는다. 공개 목록·검색·사이트맵·운영의 고정 발행본·검수 목록은 바뀌지 않으며 미리보기 확인이 게시 승인을 뜻하지 않는다.

`private-git` 모드의 앱 부팅에는 기존대로 검증된 발행본 준비가 필요하다. 외부 초안 root는 이 준비 절차를 대체하지 않는다. 발행본이 없는 합성 검사에서는 별도의 legacy 개발 모드와 합성 초안만 사용하며 운영 설정을 변경해 해결하지 않는다.

원고가 앱 폴더 밖에 있으면 Prettier가 앱과 다른 설정을 찾을 수 있다. 본문 코드의 원문 보존이 필요하면 앱 설정을 명시하고 내장 언어 포맷만 끈 뒤 원문 바인딩·타입·실행 검사를 다시 한다.

```sh
pnpm exec prettier --config "$APP_PRETTIER_CONFIG" \
  --embedded-language-formatting off --write "$ARTICLE_FILE"
```

`APP_PRETTIER_CONFIG`는 앱의 `.prettierrc.yaml`을 가리킨다. 이 옵션은 코드 검사나 공개 검수를 생략하는 설정이 아니다.

### Unfinished Work Markers

작성 중인 상태는 본문에 `작성중`, `WIP`, `TODO` 같은 편집 메모를 넣어 표현하지 않는다. frontmatter의 `status`가 문서 공개 상태의 유일한 기준이다.

```md
---
title: "Rendering Pipeline"
slug: "rendering-pipeline"
status: "draft"
---
```

HTML 주석도 편집 메모 용도로 사용하지 않는다.

```md
<!-- 작성 중 -->
```

remote renderer는 보안을 위해 raw HTML을 비활성화한다. 이 때문에 정상 주석도 화면에 문자열로 나타날 수 있고, `<!-- 작성중 →`처럼 `-->`가 아닌 문자로 닫으면 일반 본문으로 노출된다. 독자에게 필요한 안내는 callout으로 작성하고, 작성자용 작업 메모는 이슈나 작업 문서에서 관리한다.

## Image Ownership

이미지는 성격에 따라 관리 위치를 나눈다.

- 콘텐츠 이미지
  - 글 본문과 함께 배포되는 asset
  - 기본 위치는 비공개 콘텐츠 저장소의 `public/`. 기존 외부 미디어는 공개 범위·권리를 별도 확인
- 앱 UI 이미지
  - 로고, 기본 OG, placeholder, shell 장식
  - `apps/docs/public` 또는 프론트 자산 체계에서 관리

원칙:

- 콘텐츠 이미지와 앱 UI 이미지를 같은 책임으로 섞지 않는다.
- 본문 이미지 경로는 글 이동 후에도 예측 가능하게 유지한다.

## 주장과 근거를 쓰는 법

새 글을 쓰거나 기존 글의 주장·예제·결론을 고칠 때 적용한다. 아래는 **사람이 검토할 편집 기준**이다. 정해진 소제목, 글자 수, FAQ 개수, 새 frontmatter 필드를 요구하지 않는다. [Google의 유용한 콘텐츠 가이드](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)를 참고하되 검색 서비스의 인용을 보장하는 공식으로 쓰지 않는다.

### 독자가 가져갈 답부터 정한다

1. **제목**에는 독자가 겪는 증상이나 내려야 할 결정을 담는다. “검색 기능 완벽 정리”보다 “태그를 두 개 골랐는데 왜 하나만 읽힐까?”가 구체적이다.
2. **요약**은 카드나 검색 결과에 혼자 놓여도 이해되게 쓴다. “알아보겠습니다” 대신 대상과 답을 적는다. 예외가 결론을 바꾸면 요약에도 조건을 남긴다.
3. **첫 문단**에서 실제 입력이나 상황을 보여 주고 답한다. 원인을 모르는 장애는 어디까지 확인했고 무엇이 미확정인지 먼저 밝힌다.
4. **본문**에서는 소제목 바로 아래에 해당 절의 답과 근거를 가깝게 둔다. “이렇게 하면 해결됩니다” 대신 무엇을 어떻게 바꿨는지 쓴다. 그림·표·코드에만 있는 핵심 결과는 본문에도 한 문장으로 설명한다.

### 주장에 맞는 증거를 붙인다

| 글의 종류      | 독자가 확인할 근거                                                 | 결론을 좁혀야 하는 경우                                                                     |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 개념·API 설명  | 명세나 공식 문서의 해당 절, 입력과 반환값, 경계 사례               | 특정 구현에서 본 동작을 표준이 보장한다고 쓰지 않는다.                                      |
| 장애 회고      | 증상, 재현 조건, 원인 후보, 변경 전후 같은 조건에서의 재검사       | 재시도 후 성공했을 뿐이라면 복구와 원인 규명을 구분한다.                                    |
| 성능 비교      | 환경·버전, 비교 대상, 바꾼 변수, 측정 방법·횟수·단위·대표값과 편차 | 한 번 측정한 값은 그 실행의 관찰값이다. 다른 기기에서도 같은 비율로 빨라진다고 쓰지 않는다. |
| 설계·선택 기록 | 요구 조건, 검토한 대안, 선택 이유와 포기한 이점                    | 다른 선택이 나을 조건도 적는다. 팀의 선택을 보편적인 정답으로 쓰지 않는다.                  |

- **원문**: [자료 선택 순서](../architecture/docs-resource-content-roadmap.md#resource-selection-rules)에 따라 직접 열어 본 근거를 주장 가까이에 연결한다. 버전에 따라 달라지면 대상 버전과 확인일을 쓴다. 검색 결과 요약이나 AI 답변만 보고 원문을 읽은 것처럼 인용하지 않는다.
- **직접 확인**: 독자가 실행할 수 있는 최소 입력·절차와 실제 결과를 구분한다. 실행하지 않은 결과는 예상이라고 표시한다. 내부 로그나 비공개 경로를 증거로 붙이지 않는다.
- **해석**: 관찰에서 결론으로 이어지는 이유와 적용되지 않는 사례를 설명한다. 근거가 부족하면 가설로 낮추거나 문장을 뺀다. 결론이 바뀌면 제목·요약·본문을 함께 고치고 수정 이유와 시점을 남긴다. 날짜만 새로 바꾸지 않는다.
- **글 끝**: 참고 자료마다 작성 주체·제목·원문 링크·뒷받침하는 주장을 남기고 저작권 안내를 덧붙인다. 외부 자료를 복제·수정했다면 링크만으로 끝내지 말고 [출처와 저작권 규칙](../../apps/docs/AGENTS.md#블로그-출처와-저작권)을 따른다.

### 작성 예시: 조건 하나로 답이 달라지는 경우

“태그가 여러 개면 `getAll()`을 쓰세요”만으로는 값의 전달 방식이 빠진다. 아래는 반복 키와 쉼표 구분을 대조한 **합성 초안**이다. 섹션 이름이나 순서를 모든 글에 복제하지 않는다.

````md
---
title: "태그를 두 개 골랐는데 왜 하나만 읽힐까?"
slug: "repeated-query-keys"
summary: "URLSearchParams에서 같은 키가 반복될 때 get()은 첫 값만, getAll()은 모든 값을 순서대로 반환합니다."
status: "draft"
---

`?tag=web&tag=css`에서 `web`만 읽혔다면 주소에서 두 번째 태그가 사라진 것은 아닙니다.
[WHATWG URL 표준의 get() 규칙](https://url.spec.whatwg.org/#dom-urlsearchparams-get)에 따르면
`get("tag")`는 첫 번째 값만 반환합니다. 두 값을 모두 읽으려면 `getAll("tag")`를 사용하세요.

## 쉼표로 연결하면 어떻게 될까요?

Node.js 24.22.1에서 두 가지 주소 형식을 비교했습니다(2026-12-23 확인).

```js
const tags = new URLSearchParams("tag=web&tag=css");
console.log(tags.get("tag"));
console.log(tags.getAll("tag"));
console.log(new URLSearchParams("tag=web,css").getAll("tag"));
```

첫 결과는 문자열 `web`, 두 번째는 `["web", "css"]`입니다.
반면 세 번째는 `["web,css"]`입니다. 쉼표는 값의 일부이므로
태그를 어떻게 읽을지 정하기 전에 먼저 주소에 키가 반복되는지 확인하세요.

## 참고 자료와 저작권

- WHATWG, URL Standard: [get()](https://url.spec.whatwg.org/#dom-urlsearchparams-get)과 [getAll()](https://url.spec.whatwg.org/#dom-urlsearchparams-getall)의 반환 규칙을 확인했습니다.
- 예제는 이 설명을 위해 새로 작성했습니다. 명세 원문은 복제하지 않았으며 권리는 원저작권자에게 있습니다.
````

## Article Element Rules

본문 요소는 local MDX와 remote HTML/markdown의 최종 UI가 달라지지 않도록 아래 문법을 우선 사용한다.

### 본문 목차

목차는 본문의 제목에서 자동 생성한다. 작성자는 frontmatter `title`과 H2/H3/H4 계층을 정리하고, 글 안에 별도의 수동 목차를 중복 작성하지 않는다. 로컬·원격 공통 범위, 기존 앵커 보존, 모바일 접기 및 검증 코드는 [본문 목차 작성·연결 가이드](docs-article-toc-guide.md)를 따른다.

### Callout

주의, 팁, 참고 박스는 blockquote marker 문법으로 작성한다.

```md
> [!NOTE]
> 배경 설명이나 읽기 전에 알면 좋은 맥락을 적습니다.

> [!TIP]
> 바로 적용할 수 있는 실무 팁을 적습니다.

> [!WARNING]
> 장애, 보안, 성능 저하처럼 조심해야 할 내용을 적습니다.
```

규칙:

- 지원 marker는 `[!NOTE]`, `[!TIP]`, `[!WARNING]`만 사용한다.
- marker는 blockquote의 첫 텍스트로 둔다.
- 일반 인용문은 marker 없이 `>`만 사용한다.

### Table

표는 markdown table을 사용한다.

```md
| Source | Role                 |
| ------ | -------------------- |
| local  | fallback / evergreen |
| remote | operational content  |
```

규칙:

- 긴 표는 모바일에서 표 영역 내부만 가로 스크롤된다.
- 표 안에는 너무 긴 URL이나 코드 전체를 그대로 넣지 말고 요약 후 링크로 분리한다.

## Pre-Publish Checklist

글을 올리기 전 아래를 확인한다.

1. `slug`가 실제 주제를 설명하는지 확인
2. `summary`가 검색/카드에서 바로 읽히는지 확인
3. `topicLabel`이 카드 상단 라벨로 자연스러운지 확인
4. 썸네일/본문 이미지 경로가 깨지지 않는지 확인
5. heading 구조가 `h2`, `h3` 기준으로 TOC에 자연스럽게 잡히는지 확인
6. draft 문서를 실수로 published로 바꾸지 않았는지 확인
7. 본문에 `작성중`, HTML 주석 같은 편집 메모가 남지 않았는지 확인
8. 요약과 핵심 문단을 각각 따로 읽어도 [답이 성립하는 조건](#주장과-근거를-쓰는-법)이 남는지 확인
9. 핵심 주장·수치·인과관계·버전별 동작을 원문 해당 절이나 재현 결과와 대조
10. 반례 하나를 대입하고 결론이 달라지면 적용 범위를 좁혀 다시 작성
11. 참고 자료의 작성 주체·제목·링크·근거 범위와 저작권 안내 확인

핵심 주장을 뒷받침할 근거가 부족하면 발행하지 않고 초안에서 보완한다. 자동 형식 검사 통과로 이 검토를 대신하지 않는다.

## Content Style Rules

`apps/docs`는 frontmatter 외에도 최소한의 문서 형식을 검사한다.

private-git 발행 준비와 로컬 CLI는 기존 frontmatter·본문 규칙을 사용한다. 레거시 NestJS `docs-backend`도 `@web-tech/docs-content-contract/body-style`의 본문 검증기를 공유하지만, 그 API/이미지의 배포는 현재 Git 발행과 별개다. 기존 NAS 경로의 영향은 [배포 전 점검과 캐시 주의점](../architecture/docs-content-authoring-markup-policy.md#배포-영향)을 확인한다.

Hard fail:

- 비공개 `data/`, `category/` 아래에는 `md`, `mdx` 문서만 둔다. 코드 저장소 검사·manifest에서 이 위치는 `apps/docs/data`, `apps/docs/category`라는 논리 경로로 표시될 수 있다.
- 첫 heading이 H4~H6으로 시작하면 실패한다. H1은 아래 Warning 규칙을 따른다.
- heading level을 한 번에 두 단계 이상 건너뛰지 않는다.
- 코드 블록은 언어를 명시한다.
- 코드 블록은 반드시 닫는다.
- callout marker는 blockquote의 첫 텍스트로만 사용한다.
- 지원하지 않는 callout marker를 사용하지 않는다.
- 본문에 HTML 주석을 사용하지 않는다. 미완성 문서는 `status: draft`로 관리한다.

Warning:

- 코드 블록 밖의 본문 H1. frontmatter `title`과 중복될 수 있으므로 H2/H3 시작을 권장하지만, H1만으로 게시를 차단하거나 자동 H2 변환하지 않는다. 첫 heading이 H1이라는 이유로 다시 실패시키지 않는다.
- published 문서 본문이 비어 있는 경우
- published 문서에 `TODO`, `FIXME`, `임시`, `테스트용` 같은 placeholder 표현이 남은 경우
- published 문서 slug가 `test`, `sample`, `todo`, `draft` 같은 임시값인 경우

H1과 다른 hard fail이 함께 있으면 해당 실패를 해결해야 게시할 수 있다. 레거시 NAS에도 변경된 규칙을 적용하려면 공용 패키지가 포함된 백엔드 이미지의 별도 배포가 필요하다. 비공개 Git 신규 글의 게시를 위해 NAS를 수정하라는 뜻은 아니다.

## Local Validation Commands

다음 명령은 콘텐츠 저장소가 아니라 공개 코드 저장소 `web-tech` 루트에서 실행한다. 합성 검사 통과를 비공개 초안의 직접 검수 완료로 보지 않는다.

```bash
pnpm --filter docs test:content
pnpm --filter docs test:lib
pnpm --filter docs dev
```

역할:

- `test:content`
  - frontmatter 규칙 검증
- `test:lib`
  - route/search/render 관련 회귀 검증
- `dev`
  - 준비된 콘텐츠의 카드/상세/검색 노출 확인. private-git 발행 입력에서 제외된 draft의 미리보기를 보장하지 않음

고정 release 검증기는 published 글만 준비한다. 실제 원고는 [저장소 밖 초안의 로컬 미리보기](#저장소-밖-초안의-로컬-미리보기)에서 검토한다. 검사를 위해 초안을 공개 코드 디렉터리에 복사하거나 `published`로 바꾸지 않는다.

## Common Mistakes

- `status`를 빼먹어서 published 기준이 모호해지는 경우
- `slug: test`처럼 임시 slug가 오래 남는 경우
- `updatedAt`을 수정하지 않아 최신성 정보가 틀어지는 경우
- `readMinutes` 없이 카드 메타가 어색해지는 경우
- 콘텐츠 이미지와 UI 이미지를 같은 경로 책임으로 다루는 경우

## Related Docs

- [비공개 Git 작성·발행 절차](docs-private-git-content.md)
- [초안 작성 위치 결정](../architecture/adr-0036-private-git-draft-authoring.md)
- [docs-resource-content-roadmap.md](../architecture/docs-resource-content-roadmap.md)
- [docs-content-authoring-markup-policy.md](../architecture/docs-content-authoring-markup-policy.md)
- [docs-content-authoring-pipeline.md](../architecture/docs-content-authoring-pipeline.md)
- [docs-local-vs-remote-content-policy.md](../architecture/docs-local-vs-remote-content-policy.md)
- [docs-blog-improvement-roadmap.md](../architecture/docs-blog-improvement-roadmap.md)
- [blog-content-api-contract.md](../architecture/blog-content-api-contract.md)
