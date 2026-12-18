# PA1 — Astroidal Torus

Шмагайло Назар Романович, ТР-62мп. Варіант 21.

Каркасна модель астроїдального тора. JavaScript, WebGL, GLSL.

## Запуск

Відкрити `index.html` у браузері або через Live Server.

Модель обертається мишею. Лінії U та V можна відображати окремо.

## Параметризація

Для `R = 2`, `a = 1`, `θ = 0`:

```
X(u,v) = (R + a·cos³(u))·cos(v)
Y(u,v) = (R + a·cos³(u))·sin(v)
Z(u,v) = a·sin³(u)
```

`u ∈ [−π, π]`, `v ∈ [0, 2π]`.

У `model.js` координати двох сімей ламаних зберігаються у двох масивах `Float32Array`. Для малювання використовуються VBO та `gl.LINE_STRIP`.

## Тести

```bash
node --test tests/*.test.js
```

## Джерела

- [Вихідний проєкт WebGL викладача](https://github.com/ademch/WebGL)
- Krivoshapko S. N., Ivanov V. N. *Encyclopedia of Analytical Surfaces*. Springer, 2015. P. 121.
