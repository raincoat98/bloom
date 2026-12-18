---
name: Bloom
description: 꽃잎 정원에서 확인하는 생리 예정일과 주기 달력
colors:
  paper: "#ffffff"
  ground: "#fff9fa"
  ink: "#322630"
  muted: "#74636c"
  edge: "#e6dce0"
  petal: "#ffe3eb"
  petal-ink: "#692e44"
  berry: "#bf2854"
  action: "#d33561"
  rose-tint: "#ffdae5"
  rose-ink: "#aa274f"
  rose-dot: "#f36a91"
  leaf-tint: "#dcf5e9"
  leaf-ink: "#1c7056"
  leaf-dot: "#5bc398"
  iris-tint: "#efe5fe"
  iris-ink: "#7042aa"
  iris-dot: "#a471de"
  field: "#fffcfd"
  hover: "#fff0f4"
  rule: "#efe5e9"
typography:
  countdown:
    fontFamily: "Nunito, Pretendard Variable, Pretendard, -apple-system, system-ui, sans-serif"
    fontSize: 4rem
    fontWeight: 950
    lineHeight: 1.14
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Nunito, Pretendard Variable, Pretendard, -apple-system, system-ui, sans-serif"
    fontSize: 1.3125rem
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Nunito, Pretendard Variable, Pretendard, -apple-system, system-ui, sans-serif"
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.012em"
  day:
    fontFamily: "Nunito, Pretendard Variable, Pretendard, -apple-system, system-ui, sans-serif"
    fontSize: 1rem
    fontWeight: 650
    lineHeight: 1.5
    letterSpacing: "-0.012em"
  legend:
    fontFamily: "Nunito, Pretendard Variable, Pretendard, -apple-system, system-ui, sans-serif"
    fontSize: 0.8125rem
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.012em"
rounded:
  paper: 1.5rem
  field: 0.875rem
  pill: 2rem
spacing:
  inset: 1.75rem
  gap: 1.5rem
components:
  forecast:
    backgroundColor: "{colors.petal}"
    textColor: "{colors.petal-ink}"
    rounded: "{rounded.paper}"
    padding: 2rem 1.75rem 1.25rem
  save-cycle:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
    rounded: "{rounded.field}"
  save-cycle-hover:
    backgroundColor: "{colors.berry}"
  date-trigger:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    padding: 0.625rem 1rem
    rounded: "{rounded.field}"
  stepper:
    backgroundColor: "{colors.field}"
    rounded: "{rounded.field}"
  today-link:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.berry}"
    rounded: "{rounded.pill}"
    padding: 0.25rem 0.8rem
  day-band:
    height: 2.375rem
    typography: "{typography.day}"
  navigation:
    textColor: "{colors.muted}"
    backgroundColor: "{colors.paper}"
  text-link:
    textColor: "{colors.berry}"
  reset-link:
    textColor: "{colors.muted}"
---
# Design System: Bloom

## Overview
**Creative North Star: "꽃잎 정원"**

분홍 꽃을 쓴 새싹이 예정일 옆에서 하트를 안고 있다. 앱 아이콘과 로고에는 얼굴만 남겨 작은 크기에서도 같은 캐릭터를 알아볼 수 있다.

시선은 굵고 둥근 숫자에서 달력의 긴 색 띠로 옮겨 간다. 하루는 원으로, 이어지는 기간은 양끝이 둥근 띠로 읽는다.

**Key Characteristics:**
- 예정일까지 남은 일수와 실제 날짜를 한 쌍으로 표시
- 생리와 가임기는 이어진 띠, 배란일은 띠 안의 원
- 종이색 바탕과 옅은 꽃잎색 예측 면

## Colors
꽃잎색은 예정일에, 잎과 붓꽃 색은 주기 안의 서로 다른 시점에 쓴다.

### Primary
- **딸기** (#bf2854): 남은 일수, 선택한 메뉴, 키보드 초점. 기록 버튼은 더 밝은 #d33561을 쓴다.
- **꽃잎** (#ffe3eb): 예측 면. 생리 띠는 #ffdae5, 날짜는 #aa274f로 구분한다.

### Secondary
- **새잎** (#dcf5e9): 가임기 띠. 숫자는 #1c7056으로 쓴다.

### Tertiary
- **붓꽃** (#efe5fe): 배란일 원. 숫자는 #7042aa, 안쪽 테두리는 #a471de다.

### Neutral
- **종이** (#ffffff): 연분홍 바탕(#fff9fa) 위의 입력부와 달력. 본문은 #322630, 설명은 #74636c다.
- 어두운 모드에서는 바탕을 #211b21, 종이를 #30252e, 본문을 #fff5fa로 바꾼다. 띠는 어둡게, 숫자는 밝게 바꾸고 범례 점의 색은 유지한다.

### Named Rules
**The 이어진 꽃잎 Rule.** 같은 주 안에서 같은 기간이 이어지면 맞닿은 모서리를 펴고 양끝만 둥글린다.

## Typography
숫자와 영문은 Nunito, 한글은 Pretendard Variable과 Pretendard 순으로 쓰고 없으면 시스템 고딕체를 쓴다. 숫자 폭을 고정해 날짜가 바뀌어도 자릿수가 정렬된다.

### Hierarchy
- **남은 일수** (950, 4rem/1.14, 자간 −0.04em): 화면 폭에 따라 3.5rem, 3rem으로 줄인다.
- **월·입력 제목** (800, 1.3125rem, 자간 −0.025em): 두 영역에 같은 위계를 준다.
- **본문·날짜** (1rem): 본문은 400, 달력 날짜는 650, 오늘은 850이다.
- **범례** (600, 0.8125rem): 좁은 화면에서는 0.75rem으로 줄인다.

## Layout
최대 66rem 안에서 왼쪽 45%에 예측과 입력을 쌓고 오른쪽 55%에 달력을 놓는다. 두 열 아래에 안내를 둔다. 기본 안쪽 여백과 영역 간격은 각각 1.75rem과 1.5rem이다.

- 62rem 이하: 여백과 간격을 1.25rem과 1rem으로 줄인다.
- 52rem 이하: 최대 36rem 한 열에 예측, 달력, 안내 순으로 놓는다. 예측에서 주기 수정을 누르면 입력 시트가 열린다. 하단 탭과 기기의 홈 표시줄이 마지막 내용을 가리지 않게 여백을 둔다.
- 30rem 이하: 여백 1.125rem, 간격 0.875rem, 날짜 띠 높이 2.125rem을 쓴다.
- 23rem 이하: 여백은 0.875rem까지 줄이고 월 제목은 1rem으로 맞춘다.

## Elevation & Depth
**Shadow Vocabulary:** 종이 면에만 옅은 그림자(0 4px 24px rgb(106 49 73 / 5%))를 둔다. 어두운 모드에서는 면의 명도 차이만 남긴다. 예측 영역은 꽃잎색 자체로 구분한다.

## Shapes
종이와 예측 면의 모서리는 1.5rem, 30rem 이하에서는 1.25rem이다. 입력과 기록 버튼은 0.875rem으로 맞춘다. 원은 하루와 범례 점을, 긴 둥근 표지는 주기 상태를 나타낸다.

## Components
- **예측:** 왼쪽 54%에 제목, 남은 일수, 요일이 포함된 날짜를 놓고 오른쪽에 새싹을 둔다. 구분선 아래에는 현재 상태, 주기 일수와 수정 링크를 둔다.
- **월 달력:** 일곱 열에 높이 2.375rem의 띠를 그린다. 아래의 일정 행을 누르면 해당 월로 이동해 시작일을 표시한다. 이번 달에 별도 표시가 없으면 오늘 버튼을 비활성화한다.
- **입력:** 시작일과 일수 조절기의 최소 높이는 3.125rem이다. 날짜를 열면 1px 테두리가 딸기색으로 변한다. 범위 끝에서는 해당 조절 버튼의 불투명도를 40%로 낮춘다.
- **기록:** 흰 글자의 버튼을 누르면 98%로 줄고, 저장 결과는 버튼 문구나 상태 메시지로 알린다. 보조 동작은 글자 링크로 두고 마우스를 올리면 밑줄을 긋는다.
- **탐색:** 오늘, 증상 관리, 이력 관리를 선 아이콘과 함께 쓴다. 큰 화면은 상단 메뉴 아래에 3px 색선을 남긴다. 작은 화면은 설정을 포함한 네 탭을 하단에 고정하고 선택한 탭 위에 색선을 둔다.
- **바텀시트:** 작은 화면에서는 주기 입력, 날짜 선택, 기록 관리, 계정 메뉴를 아래에서 연다. 상단 손잡이를 아래로 내리거나 바깥을 눌러 닫는다. 주기 수정은 적용하거나 기록할 때만 반영한다.

## Do's and Don'ts
### Do:
- **Do** 오늘은 바탕과 글자를 반전하고, 일정에서 찾아간 날짜는 2px 외곽선으로 구분한다.
- **Do** 주기 색을 범례의 점과 일정 행의 아이콘에 반복하고 이름을 함께 쓴다.

### Don't:
- **Don't** 생리와 가임기가 겹치는 날에 한쪽을 지우지 않는다. 아래 20%에 가임기 색을 남긴다.
- **Don't** 예측을 확정된 날짜로 쓰거나 피임에 쓸 수 있다고 안내하지 않는다.
