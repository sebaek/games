# SEBAEK GAMES

설치 없이 브라우저에서 바로 즐기는 미니게임 모음입니다.

▶ 플레이: https://sebaek.github.io/games/

## 구조

```
index.html        # 메인 페이지 (게임 목록)
<게임-id>/index.html  # 각 게임 (예: 2048/index.html)
```

## 새 게임 추가하기

1. `<게임-id>/` 폴더를 만들고 `index.html`을 넣습니다.
2. 메인 `index.html`의 `GAMES` 배열에서 해당 게임의 `status`를 `'ready'`로 바꿉니다.
