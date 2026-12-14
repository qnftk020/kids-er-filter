<div align="center">
  <h1>Experiment 001</h1>
</div>

<div align="center">

[![Svelte](https://img.shields.io/badge/Svelte-5-orange.svg)](https://svelte.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue.svg)](https://www.typescriptlang.org)
[![pnpm](https://img.shields.io/badge/pnpm-10.33.3-yellow.svg)](https://pnpm.io)
[![Three.js](https://img.shields.io/badge/Three.js-0.182-black.svg)](https://threejs.org)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Face%20Landmarker-green.svg)](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)

</div>

**Experiment 001** is a minimal browser-based face tracking experiment built with Svelte 5, MediaPipe, Threlte, Three.js, and Tweakpane.

It captures webcam input, tracks facial landmarks in real time, and renders a configurable metallic face mesh over the detected face.

---

## 소아응급실 가면 (이 버전에서 바뀐 점)

원본의 렌더링(얼굴 3D 메시, MeshPhysicalMaterial, 조명, 조절 패널)은 그대로 두고 다음을 더했습니다.

- **가면 선택**: 조절 패널 맨 위 `가면`에서 고릅니다. `메탈 (원본)`은 원래 디자인 그대로이고, 곰돌이·판다·호랑이·토끼·사자·강아지·고양이·산타는 얼굴 메시에 그린 텍스처를 같은 조명으로 렌더링한 가면입니다. 입은 뚫려 있어 아이의 웃는 입이 보입니다.
- **섞기**: 아이마다 다른 가면을 씌우고, 화면에 있는 동안 자기 가면을 유지합니다.
- **귀/모자**: 가면과 같은 재질로 만든 3D 귀(동그란 귀, 토끼 귀, 뾰족 귀, 늘어진 강아지 귀), 사자 갈기, 산타 모자. 머리 자세를 따라 돌고, 머리 뒤로 넘어가는 부분은 가려집니다. 패널의 `귀/모자`에서 `자동`(가면에 맞게)이나 원하는 것을 고릅니다 (`src/lib/accessories.ts`).
- **머리까지 이어진 가면**: 동물 가면은 얼굴 메시를 이마 위로 정수리까지 늘려(`src/lib/headExtension.ts`), 텍스처와 음영이 이음매 없이 한 면으로 이어집니다. 가면과 귀 사이로 머리카락이 보이지 않습니다. 사자 갈기는 스텐실로 얼굴이 그려진 자리를 피해 그려져 가면 테두리 뒤에서 펼쳐집니다.
- **빛나는 눈**: 눈을 가리고 가면마다 어울리는 빛나는 눈을 넣었습니다 (메탈: 아이언맨 슬릿, 곰·판다·토끼: 동그란 눈, 호랑이·사자: 고양이 눈, 산타: 웃는 눈). 은은하게 맥동하고, 눈 앞의 조명이 가면 표면을 비춥니다. 패널 `Eyes`에서 `가면 색`을 끄면 원하는 빛 색으로 바꿀 수 있습니다.
- **입**: 가면 색에 맞춘 테두리가 둘린 입 구멍으로 아이의 웃는 입이 보입니다.
- **여러 명 동시 추적**: 최대 4명 (`src/lib/runes/faceLandmarker.svelte.ts`의 `MAX_FACES`).
- **떨림 보정**: `src/lib/tracker.ts`가 프레임 사이에 아이를 구분하고 점 위치를 부드럽게 합니다.
- **사이트**: https://qnftk020.github.io/kids-er-filter/ (GitHub Pages, `main`에 올리면 자동 배포)
- **태블릿 (iPad Safari, 안드로이드 Chrome)**: 프레임이 떨어지면 렌더링 해상도를 한 단계씩 낮추고, 여유가 생기면 다시 올립니다 (`src/lib/components/AdaptiveQuality.svelte`, 패널 `성능`에서 확인). 화면이 꺼지지 않게 하고(Wake Lock), 앱을 내렸다 올려 카메라가 끊기면 다시 켭니다. 홈 화면에 추가하면 브라우저 막대 없이 전체 화면으로 열립니다.
- **오프라인 캐시**: 서비스 워커가 처음 방문 때 앱과 얼굴 인식 모델을 기기에 저장해, 다시 열 때 빠르고 와이파이가 잠깐 끊겨도 동작합니다 (`src/service-worker.ts`).
- **외부 접속 없음**: `pnpm install` 때 얼굴 인식 모델과 WASM을 `static/`에 받아 두므로 병원 내부망에서도 동작합니다. 영상은 브라우저 안에서만 처리되고 저장하거나 보내지 않습니다.

새 가면은 `src/lib/masks.ts`의 `MASKS`에 그리기 함수를 하나 더 넣으면 패널에 자동으로 나타납니다.

---

## Features

- **Realtime face tracking** with MediaPipe Face Landmarker.
- **Procedural mask rendering** with `MeshPhysicalMaterial`.
- **Minimal control surface** powered by Tweakpane.
- **Svelte 5 native** application structure.
- **pnpm-based workflow**.

---

## Usage

### Install

```bash
pnpm install
```

### Develop

```bash
pnpm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Check

```bash
pnpm run check
```

### Build

```bash
pnpm run build
```

### GitHub Pages

Every push to `main` builds the site and publishes it with `.github/workflows/deploy.yml`.
To build the same thing locally under a sub-path:

```bash
BASE_PATH=/kids-er-filter pnpm run build
```

---

## License

This project is licensed under the MIT License.

See the `LICENSE` file for details.
