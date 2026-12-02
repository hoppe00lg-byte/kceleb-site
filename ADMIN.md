# K-CELEB 관리자 페이지 · 구글 시트 연동 (2026-12-02 구축)

케이셀럽 쇼핑몰(`https://www.kceleb.kr`)에 붙은 **전용 관리자 페이지 + DB + 구글 시트 연동**입니다.
추가 비용은 0원입니다 (Cloudflare Pages 무료 티어 + D1 무료 티어).

## 1. 접속

| 항목 | 값 |
|---|---|
| 관리자 주소 | **https://www.kceleb.kr/admin** |
| 로그인 | 관리자 비밀번호 1개 (아래 "비밀번호" 참고) |
| 세션 | 로그인 후 12시간 유지, [로그아웃]으로 즉시 종료 |
| 쇼핑몰 | https://www.kceleb.kr (수정하면 최대 30초 뒤 반영) |

- 주소를 알아도 비밀번호가 없으면 들어올 수 없습니다. `robots` 로 검색 노출도 막아 두었습니다.
- 로그인 8회 실패하면 10분간 잠깁니다.
- **비밀번호 변경**: [AI 등록·설정] 탭 → 비밀번호 변경. 바꾸면 서버 DB에 해시로 저장되어 이후 그 비밀번호를 씁니다.

## 2. 상품 관리

- **[+ 새 상품]**: 한국어 상품명·가격만 넣고 저장해도, 비어 있는 영어·스페인어·중국어·러시아어·베트남어 칸을 자동으로 번역해 채웁니다.
- 사진은 파일을 고르면 브라우저에서 가로 900px 이하 JPEG로 줄여 DB에 저장합니다(별도 이미지 서버 불필요).
- **[수정]** 모달에서 언어 탭(EN/ES/中文/RU/VI)별 상품명·설명을 직접 고칠 수 있고, [한국어에서 자동 번역] 버튼으로 해당 언어만 다시 채울 수 있습니다.
- **삭제**는 숨김 처리(복구 가능)이고, 목록에서 [복구]로 되살립니다.
- **노출**을 끄면 쇼핑몰에서 사라집니다(재고와 무관).

## 3. 주문 관리

- 쇼핑몰에서 결제(주문 완료)를 누르면 **주문이 서버 DB에 실제로 저장**됩니다. 주문번호·주문자·주소·결제수단·금액·상품이 남습니다.
- 상태: 신규주문 → 결제대기 → 접수(준비중) → 배송중 → 완료 / 취소. 표에서 바로 바꿉니다.
- [상세]에서 배송지·연락처·메모까지 확인.

## 4. 구글 시트 연동

시트: **K-CELEB 상품 관리 시트**
https://docs.google.com/spreadsheets/d/1e3xiMqYNWqVcjBmV2AyXp3jq6eZjt7VU-_Lw9JVcFJA/edit

- 시트는 "링크가 있는 모든 사용자 · 뷰어"로 공유되어 있어야 [구글 시트 동기화] 버튼이 읽을 수 있습니다(2026-12-02 사용자 승인 후 설정됨). 공유를 끄면 동기화만 멈추고 쇼핑몰은 정상 동작합니다.
- 시트에 행을 추가·수정하고 관리자 페이지 [구글 시트] 탭에서 **[구글 시트 동기화]** → 신규/갱신 건수가 표시됩니다.
- 열(첫 줄) 이름은 아래 중 아무거나 써도 인식합니다(대소문자·공백 무시):
  `id` · `상품명`/`name_ko` · `카테고리`/`category` · `가격`/`price` · `정가`/`was` · `재고`/`stock` · `노출`/`visible` · `베스트`/`best` · `타임딜`/`deal` · `사이즈`/`size` · `이미지URL`/`img` · `설명`/`desc_ko` · `name_en`…`name_vi` · `desc_en`…`desc_vi` · `피부고민`/`concerns` · `평점`/`rat` · `리뷰수`/`rev`
- `id`를 비우면 자동 생성. 기존 상품 id를 적으면 그 상품이 수정됩니다.
- 시트에 **없는 열**은 지금 값을 그대로 둡니다(예: 평점·리뷰 열을 지워도 별점이 0이 되지 않음).
- 외국어 칸을 비우면 한국어에서 자동 번역해 채웁니다(동기화 시).
- **[현재 상품 CSV 내려받기]** 로 지금 DB 상태를 CSV로 받아 시트에 붙여넣을 수도 있습니다.
- 시트를 공유하고 싶지 않으면 **[2. CSV 파일·붙여넣기]** 로 시트/엑셀의 CSV를 올리거나 표를 붙여넣어 반영하면 됩니다.

## 5. 쫑이(AI 어시스턴트) 직접 등록

관리자 [AI 등록·설정] 탭에 **AI 등록 키**가 있습니다. 이 키로 상품을 바로 등록할 수 있습니다.

```bash
curl -X POST https://www.kceleb.kr/api/ai/products \
  -H "x-api-key: <AI 등록 키>" -H "content-type: application/json" \
  -d '{"name_ko":"제주 감귤 초콜릿","price":12000,"was":15000,"cat":"kfood","stock":30,
       "size":"100 g","img":"https://.../photo.jpg","desc_ko":"제주 감귤로 만든 수제 초콜릿"}'
```

- 응답에 5개국어로 번역된 상품이 담겨 옵니다. `"translate": false` 로 자동 번역을 끌 수 있습니다.
- 여러 개는 `{"products":[...]}` 로 한 번에.
- 조회: `GET /api/ai/products` (같은 키).
- 키 재발급: [키 재발급] — 기존 키는 즉시 무효.

## 6. 구조 (기술 메모)

```
index.html, admin.html        쇼핑몰 / 관리자 화면
js/data.js                    기본 상품(폴백)
js/live.js                    /api/products 에서 상품을 받아오고, 실패하면 data.js 사용
js/app.js                     쇼핑몰 동작 (주문 시 /api/orders 로 저장)
js/admin.js, css/admin.css    관리자 동작·스타일
_worker.js                    (빌드 산출물) API + 정적 파일 서빙 — Cloudflare Pages advanced mode
tools/worker.src.js           위 워커의 원본(수정은 이 파일에서)
tools/build.py                빌드 + D1/바인딩 설정 + 배포 (node·wrangler 없이 API 로)
```

- DB: Cloudflare D1 `kceleb-store` (SQLite). 테이블 `products`, `orders`, `settings`.
- API: `/api/products`(공개 상품), `/api/orders`(주문 저장), `/api/admin/*`(로그인·상품·주문·시트·번역), `/api/ai/products`(AI 등록).
- 번역: Cloudflare Workers AI `mistral-small-3.1-24b-instruct` 우선, 실패 시 다국어 전용 모델 → MyMemory → Google 순 폴백. 무료 한도 안에서 동작합니다.
- 이미지: DB에 data URL로 저장(장당 100~200KB). 상품 수백 개를 넘기면 R2로 옮기는 것이 좋습니다.

### 다시 배포하기

```bash
cd work/kceleb-site
python3 tools/build.py deploy          # 빌드 + 업로드(약 1~2분 뒤 반영)
python3 tools/build.py setup --password '<관리자 비밀번호>'   # D1/환경변수 재설정(필요할 때만)
```

API 토큰: `/workspace/.secrets/cf-api-token` (Cloudflare 계정 `hoppe00lg@gmail.com`, Pages·D1 편집 권한).
관리자 비밀번호·세션 시크릿: `/workspace/.secrets/kceleb-admin.json`.

## 7. 아직 남은 것 / 알아둘 점

- **실제 결제 연동은 아직 없습니다**(주문서만 저장). PG(엑심베이·페이팔 등) 연동은 별도 작업입니다.
- **회원 로그인/배송 추적**은 데모 화면 그대로입니다.
- 문의(상담) 위젯의 WhatsApp·텔레그램·카카오 링크는 여전히 예시 주소입니다.
- 결제 완료 시 재고가 자동으로 줄지는 않습니다(원하면 다음 단계에서 추가).
- 관리자 페이지는 한 명이 쓰는 전제입니다. 여러 명이 쓰려면 사용자별 계정이 필요합니다.
