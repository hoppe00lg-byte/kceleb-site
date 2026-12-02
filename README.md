# K-CELEB (케이셀럽) — 글로벌 쇼핑몰

**운영 주소**: https://www.kceleb.kr · **관리자**: https://www.kceleb.kr/admin (자세한 사용법은 [ADMIN.md](ADMIN.md))

상품·주문은 Cloudflare D1에 저장되고, 관리자 페이지에서 등록·수정·삭제, 주문 상태 변경, 구글 시트 1클릭 동기화가 됩니다.
아래는 초기 정적 프로토타입 설명입니다.

`www.kceleb.kr` 기획서(2026-12-02)와 함께 전달된 **동작하는 웹 프로토타입**입니다.
이미지 목업이 아니라 브라우저에서 실제로 눌러볼 수 있는 사이트입니다.

## 여는 방법

`index.html`을 크롬·사파리·엣지로 열면 됩니다. 서버·인터넷 연결이 필요 없습니다
(폰트·이미지·스크립트 모두 로컬 포함). 휴대폰에서 보려면 폴더를 그대로 열거나
간단한 정적 서버(`python3 -m http.server`)로 띄우세요.

## 구현된 것

| 구분 | 내용 |
|---|---|
| 언어 | 영어(EN) · 스페인어(ES) · 중국어(ZH) · 러시아어(RU) · 베트남어(VI) 실시간 전환. 메뉴·상품명·설명·리뷰·장바구니·결제·배송·상담 문구까지 전부 교체 |
| 통화 | USD · EUR · CNY · RUB · VND 환산 표시 (원장 가격은 KRW, `js/data.js`의 RATES) |
| 배송국 | 12개국. 선택 시 통화·결제수단·소셜 로그인·배송비·예상 소요일이 함께 변경 |
| 회원가입 | 권역별 소셜 로그인: 글로벌 Google·Apple·WhatsApp / 스페인어권 +Facebook / 중국 WeChat·Alipay / CIS Telegram·VK / 베트남 Zalo·Facebook. WhatsApp은 6자리 OTP 화면까지 동작 |
| 결제 | 카드·PayPal·Apple/Google Pay·Klarna / Alipay·WeChat Pay·UnionPay / MoMo·VNPay·ZaloPay / Mercado Pago·OXXO / Kaspi·Uzcard |
| 장바구니 | 드로어, 수량 변경, 무료배송까지 남은 금액, 중량 기준 배송비 자동 계산, 위시리스트 |
| 체크아웃 | 배송지 → 결제수단 → 확인 3단계, 주문번호 발급 화면 |
| 상담 | WhatsApp · Telegram · KakaoTalk 3채널 플로팅 위젯 + 푸터 링크 |
| 반응형 | PC 1440 / 태블릿 1024 / 모바일 390. 모바일 전용 메뉴 드로어·검색 오버레이·하단 탭바 |
| 상품 | 12개 데모 상품, 6개 카테고리, 5개 피부 고민 필터, 타임딜 카운트다운, 별점·리뷰 |

## 파일 구조

```
index.html        화면 마크업
css/style.css     스타일 (반응형 포함)
css/fonts.css     Inter 웹폰트 (@font-face)
js/data.js        기본 상품·국가·환율·리뷰 데이터 (API 실패 시 폴백)
js/live.js        D1 API에서 상품 실시간 로드
js/admin.js       관리자 페이지 동작
css/admin.css     관리자 페이지 스타일
admin.html        관리자 페이지
_worker.js        (빌드 산출물) API·정적 서빙 워커
tools/            worker.src.js + build.py (빌드·배포)
js/i18n.js        5개 언어 사전
js/app.js         화면 렌더링·상태·이벤트
img/              상품·히어로 이미지 (AI 생성 목업)
fonts/            Inter woff2 서브셋
_dev/             제작·검수용 스크립트와 로컬 스크린샷 라이브러리 (배포 시 불필요)
_src/             상품 이미지 원본 PNG (사이트는 img/*.jpg 사용)
```

## 실제 오픈 전에 바꿔야 하는 것

1. **상담 딥링크 3개** — `index.html`의
   `https://wa.me/821000000000`(업무용 번호로 교체),
   `https://t.me/kceleb_support`, `https://pf.kakao.com/_kcelebsupport/chat`.
   현재 값은 예시이며 개인 번호가 아닙니다.
2. **환율** — `js/data.js`의 `KC.RATES`. 실제로는 1일 1회 갱신하거나 결제 시점 환율로 계산합니다.
3. **배송비** — `KC.COUNTRIES`의 `ship`(첫 500g) / `add`(500g 추가) 값. 우체국 계약 요율로 교체.
4. **상품·이미지·리뷰** — 데모 데이터입니다. 실제 상품·가격·유통기한으로 교체.
5. **결제·로그인** — 데모입니다. 실제 승인·과금·본인확인이 일어나지 않습니다.
   카드 입력값은 화면 예시일 뿐 저장되지 않습니다.
6. **약관·사업자 정보** — 푸터의 링크는 자리표시자입니다. 실제 정책 페이지로 연결하세요.

## 디자인 기준

- 화이트 바탕 + 잉크(#14161A) + 로즈(#D94861) + 크림(#FAF7F3)
- 상품 사진이 주인공이 되도록 여백을 넓게, 텍스트는 작게
- 첫 화면에서 "무엇을 파는지"보다 "어디로 언제 오는지"를 먼저 보여줌
