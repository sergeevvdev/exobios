import { buildError, enqueue } from "./jobs";
import {
  alloy,
  buildRange,
  capacity,
  distance,
  inside,
  kinds,
  nearby,
  placeModule,
  placementError,
  powered,
  powerRange,
  specs,
  stored,
  toggleGenerator,
  transfer,
  type Kind,
} from "./base";
import { items, stackLimit, supplies, type Game } from "./survival";
import type { Point } from "./world";

const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
function write(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

export function construction(
  canvas: HTMLCanvasElement,
  current: () => Game,
  save: () => void,
  notify: (message: string) => void,
  colony: () => boolean,
) {
  let selected: Kind | undefined;
  const depot = el("depot") as HTMLDialogElement;
  const build = button("build"),
    operate = button("operate"),
    grid = el("grid"),
    hint = el("hint");
  const controls = kinds.map((kind, i) => {
    const b = document.createElement("button");
    b.innerHTML = `<kbd>${i + 1}</kbd>${specs[kind].name}<small></small>`;
    b.onclick = () => select(kind);
    el("catalog").append(b);
    return b;
  });
  function select(kind?: Kind) {
    selected = kind;
    canvas.focus();
    build.setAttribute("aria-pressed", String(!!kind));
    el("planning").hidden = !kind;
    el("bag").hidden = !!kind;
    controls.forEach((b, i) => {
      b.disabled = colony() && !!current().base.sites[kinds[i]];
      b.setAttribute("aria-pressed", String(kind === kinds[i]));
      write(
        b.querySelector("small")!,
        current().base.sites[kinds[i]]
          ? colony()
            ? "Установлен"
            : "Перенести"
          : specs[kinds[i]].cost + " спл.",
      );
    });
  }
  function toggle() {
    if (build.disabled) return;
    select(
      selected
        ? undefined
        : (kinds.find((k) => !current().base.sites[k]) ?? "shelter"),
    );
  }
  build.onclick = toggle;
  function stockView() {
    const game = current();
    write(el("stockTitle"), `Склад · ${stored(game)} / ${capacity}`);
    const rows = items.map((item) => {
      const row = document.createElement("div");
      row.textContent = supplies[item].name;
      for (const op of ["deposit", "withdraw"] as const) {
        const b = document.createElement("button");
        const count = game.bag[item],
          held = game.base.stock[item];
        b.disabled =
          op === "deposit"
            ? count === 0 || stored(game) === capacity
            : held === 0 || count >= stackLimit;
        b.textContent =
          op === "deposit" ? "Сдать · " + count : "Взять · " + held;
        b.onclick = () => {
          if (transfer(game, item, op)) {
            save();
            stockView();
          }
        };
        row.append(b);
      }
      return row;
    });
    el("stock").replaceChildren(...rows);
  }
  depot.onclose = () => canvas.focus();
  button("leave").onclick = () => depot.close();
  function interact() {
    const g = current();
    if (nearby(g) === "depot") {
      stockView();
      depot.showModal();
      save();
    } else if (toggleGenerator(g)) {
      save();
      canvas.focus();
    }
  }
  operate.onclick = interact;
  function update(blocked: boolean, hasPickup: boolean) {
    const g = current();
    const { generator, shelter, depot } = g.base.sites;
    const action = !colony() && !blocked && !selected && nearby(g);
    const disabled =
      blocked || (colony() && kinds.every((k) => g.base.sites[k]));
    if (build.disabled !== disabled) build.disabled = disabled;
    write(el("metal"), alloy(g) + " спл.");
    const rows = [];
    if (generator)
      rows.push(g.base.running ? "Генератор · 2 кВт" : "Генератор выключен");
    if (shelter) {
      if (powered(g))
        rows.push(inside(g) ? "Восстановление O₂ и воды" : "Убежище · 2 кВт");
      else
        rows.push(
          !generator
            ? "Убежище без генератора"
            : distance(generator, shelter) > powerRange
              ? "Убежище вне сети"
              : "Убежище без питания",
        );
    }
    if (depot) rows.push("Склад · " + stored(g) + " / " + capacity);
    write(grid, rows.join("\n"));
    if (grid.hidden !== (rows.length === 0)) grid.hidden = rows.length === 0;
    const hidden = !action;
    if (operate.hidden !== hidden) operate.hidden = hidden;
    if (action)
      write(
        operate,
        (hasPickup ? "" : "E · ") +
          (action === "depot"
            ? "Открыть склад"
            : g.base.running
              ? "Выключить генератор"
              : "Включить генератор"),
      );
  }
  function plan(point?: Point) {
    if (!selected) return;
    const g = current(),
      sites = g.base.sites;
    const error = point
      ? (colony() ? buildError : placementError)(g, selected, point)
      : "";
    const other =
      selected === "generator"
        ? sites.shelter
        : selected === "shelter"
          ? sites.generator
          : undefined;
    const connection =
      point && other
        ? distance(point, other) <= powerRange
          ? " · В сети"
          : " · Вне сети"
        : "";
    const info =
      error === "Недостаточно сплава"
        ? "Соберите сплав с оранжевыми лентами"
        : error;
    const line =
      info ||
      (!point
        ? "Наведите на грунт"
        : (colony()
            ? "Поручить"
            : sites[selected]
              ? "Перенести"
              : "Установить") +
          " · щелчок" +
          connection);
    write(
      hint,
      line +
        "\n" +
        (colony()
          ? "Строительство по очереди · Esc — отмена"
          : `До ${buildRange} м от героя · Питание до ${powerRange} м · Esc — отмена`),
    );
    if (hint.dataset.invalid !== String(!!error))
      hint.dataset.invalid = String(!!error);
    if (point) return { kind: selected, point, valid: !error };
  }
  function place(point: Point) {
    if (!selected) return;
    const g = current();
    if (colony()) {
      const error = buildError(g, selected, point);
      if (error) return notify(error);
      if (!enqueue(g, { type: "build", kind: selected, point }))
        return notify("Проверьте очередь и соседние площадки");
      select();
      save();
      return;
    }
    if (placeModule(g, selected, point)) {
      notify(
        selected === "generator"
          ? "Подойдите к генератору и нажмите E"
          : specs[selected].name + " · готово",
      );
      select();
      save();
    }
  }
  return {
    get selected() {
      return selected;
    },
    get inDepot() {
      return depot.open;
    },
    plan,
    place,
    interact,
    update,
    cancel() {
      if (selected) select();
    },
    key(code: string) {
      if (code === "KeyB") {
        toggle();
        return true;
      }
      if (!selected) return false;
      if (code === "Escape") select();
      const kind = kinds[["Digit1", "Digit2", "Digit3"].indexOf(code)];
      if (kind) select(kind);
      return true;
    },
  };
}
