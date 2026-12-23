import { travel, toggleRig } from "./regions";
import { rig } from "./world";
import { distance } from "./base";
import { action, near, threatened } from "./field";
import { colonyHud } from "./colonyHud";
import {
  danger,
  other,
  names,
  release,
  rescue,
  switchLeader,
  type Id,
} from "./crew";
import { crewStep } from "./autonomy";
import { step } from "./world";
import { Drill, inReach } from "./mining";
import { reactions, reserve, veins } from "./ecology";
import { construction } from "./construction";
import { inside, powered, nearby, yieldPerBundle } from "./base";
import {
  advance,
  collect,
  items,
  nearest,
  newGame,
  restore,
  stackLimit,
  supplies,
  use,
  type Game,
  type Item,
} from "./survival";
import { load } from "./storage";

const icons = {
  oxygen:
    '<rect x="7" y="5" width="10" height="16" rx="3"/><path d="M10 5V2h4v3M7 11h10M7 15h10"/>',
  water:
    '<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12ZM9 14q0 3 3 4"/>',
  health:
    '<rect x="2" y="6" width="20" height="15" rx="3"/><path d="M9 6V3h6v3M12 10v7m-3.5-3.5h7"/>',
};
const button = (id: string) =>
  document.querySelector<HTMLButtonElement>("#" + id)!;
const element = (id: string) => document.getElementById(id)!;
function text(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}
function show(el: HTMLElement, value: string) {
  text(el, value);
  const hidden = !value;
  if (el.hidden !== hidden) el.hidden = hidden;
}

export function survivalHud(
  canvas: HTMLCanvasElement,
  resetCamera: (colony: boolean) => void,
) {
  let game = newGame();
  let slot: Awaited<ReturnType<typeof load>> | undefined;
  let ready = false,
    message = "",
    until = 0,
    elapsed = 0,
    free = false;
  const dialog = document.querySelector("dialog")!;
  const prompt = button("collect");
  const notice = element("notice"),
    status = element("saved"),
    problem = element("problem");
  const file = document.querySelector<HTMLInputElement>("#file")!;
  const inColony = () => free && !!game.crew.mate;
  const camp = construction(canvas, () => game, save, notify, inColony);
  const colony = colonyHud(
    canvas,
    () => game,
    save,
    notify,
    choose,
    () => take(),
  );
  function choose(id: Id) {
    if (id !== game.crew.active && !switchLeader(game)) return;
    direct();
    save();
  }
  function direct() {
    stopMining();
    camp.cancel();
    free = false;
    colony.setSpeed(1);
    release(game, game.crew.active);
    resetCamera(false);
    canvas.focus();
  }
  function restoreMode() {
    if (!game.crew.jobs.some((j) => j.worker === game.crew.active))
      return direct();
    free = true;
    colony.setSpeed(1);
    resetCamera(true);
  }
  function simulate(held: boolean) {
    const active = game.crew.active;
    const alive = !!game.crew.mate?.vitals.health;
    advance(game, step);
    if (!game.vitals.health) return;
    if (active !== game.crew.active) {
      direct();
      notify("Потеря экипажа · Под управлением " + names[game.crew.active]);
      save();
      return;
    }
    if (alive && !game.crew.mate?.vitals.health) {
      colony.setSpeed(1);
      notify("Потеря экипажа · " + names[other(game)]);
      save();
    }
    if (colony.speed > 1 && danger(game)) {
      colony.setSpeed(1);
      notify("Угроза для экипажа · скорость 1×");
    }
    miningStep(held, step);
    if (crewStep(game, inColony())) save();
  }

  const map = element("map") as HTMLDialogElement;
  function atlas() {
    camp.cancel();
    stopMining();
    const { station: s, remote } = game.world;
    element("route").classList.toggle("remote", remote);
    text(
      element("summary"),
      "Буровая · " +
        (s.running ? "работает" : "остановлена") +
        " · Доставлено " +
        s.delivered +
        " · В пути " +
        (s.produced - s.delivered) +
        " · Остаток жилы " +
        (reserve - (remote ? game : game.world.other).ecology.east.mined),
    );
    button("go").disabled = !!game.crew.jobs.length;
    text(
      button("go"),
      game.crew.jobs.length
        ? "Завершите или отмените задания"
        : remote
          ? "В Пустоши"
          : "На Стеклянный риф",
    );
    map.showModal();
  }
  button("atlas").onclick = atlas;
  button("go").onclick = () => {
    if (travel(game)) {
      map.close();
      direct();
      save();
    }
  };
  button("back").onclick = () => map.close();
  map.onclose = () => canvas.focus();
  function pump() {
    if (!free && toggleRig(game)) save();
    else notify("Подойдите к буровой на рифе");
    canvas.focus();
  }
  button("pump").onclick = pump;
  const paused = () =>
    !ready ||
    dialog.open ||
    map.open ||
    camp.inDepot ||
    document.hidden ||
    game.vitals.health === 0;
  const drill = new Drill();
  const mine = button("mine");
  const durations = reactions.map(
    ({ seconds }) => seconds.toLocaleString("ru-RU") + " с / ед.",
  );
  let pointerHeld = false;
  function stopMining() {
    pointerHeld = false;
    drill.cancel();
  }
  mine.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    mine.setPointerCapture(e.pointerId);
    canvas.focus();
    pointerHeld = true;
  };
  mine.onlostpointercapture = stopMining;
  window.addEventListener("blur", stopMining);
  function miningStep(held: boolean, dt: number) {
    const id = drill.step(
      game,
      !free && !camp.selected && !paused() && (held || pointerHeld),
      dt,
    );
    if (id) save();
  }
  function showVein() {
    const id = !free && !camp.selected && !paused() ? inReach(game) : undefined;
    if (!id) {
      if (!mine.hidden) mine.hidden = true;
      stopMining();
      return;
    }
    const cell = game.ecology[id],
      state = reactions[cell.stage];
    const exhausted = cell.mined === reserve;
    if (mine.hidden) mine.hidden = false;
    if (mine.disabled !== exhausted) mine.disabled = exhausted;
    if (mine.dataset.stage !== String(cell.stage))
      mine.dataset.stage = String(cell.stage);
    text(element("vein"), veins[id].name);
    text(
      element("response"),
      state.name + " · " + (reserve - cell.mined) + " ед.",
    );
    text(
      element("work"),
      exhausted
        ? "Запас исчерпан"
        : (drill.zone ? "Добыча" : "Удерживайте R") +
            " · " +
            durations[cell.stage],
    );
    mine.style.setProperty("--progress", 100 * drill.progress + "%");
  }
  function notify(value: string) {
    message = value;
    until = performance.now() + 2000;
  }
  function unavailable() {
    slot = undefined;
    text(status, "Автосохранение недоступно. Скачайте прогресс в JSON.");
    show(
      element("warning"),
      "Автосохранение отключено. Скачайте JSON в меню паузы.",
    );
  }
  function save() {
    if (!ready || !slot) return;
    elapsed = 0;
    text(status, "Сохранение…");
    slot.save(game).then(() => {
      if (slot) text(status, "Прогресс сохранён в этом браузере.");
    }, unavailable);
  }
  function openMenu() {
    if (!ready || dialog.open) return;
    camp.cancel();
    const dead = !game.vitals.health;
    text(element("title"), dead ? "Экспедиция завершена" : "Пауза");
    show(
      element("reason"),
      dead
        ? "Здоровье исчерпано. Начните заново или загрузите сохранение."
        : "",
    );
    button("resume").hidden = dead;
    show(problem, "");
    dialog.showModal();
    save();
  }
  function resume() {
    if (!game.vitals.health) return;
    dialog.close();
    canvas.focus();
  }
  function replace(next: Game) {
    stopMining();
    game = next;
    restoreMode();
    until = 0;
    dialog.close();
    if (!game.vitals.health) openMenu();
    else {
      canvas.focus();
      save();
    }
  }
  button("menu").onclick = openMenu;
  button("resume").onclick = resume;
  dialog.oncancel = (e) => {
    e.preventDefault();
    resume();
  };
  button("restart").onclick = () => {
    if (
      !game.vitals.health ||
      confirm("Заменить текущий прогресс новой экспедицией?")
    )
      replace(newGame());
  };
  button("export").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(game)], { type: "application/json" }),
    );
    link.download = "EXOBIOS-save.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  button("import").onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    try {
      if (selected.size > 65536) throw Error();
      const next = restore(JSON.parse(await selected.text()));
      if (!next) throw Error();
      if (
        dialog.open &&
        confirm("Заменить текущую экспедицию данными из файла?")
      )
        replace(next);
    } catch {
      show(
        problem,
        "Файл повреждён или версия сохранения не поддерживается. Прогресс не изменён.",
      );
    }
  };
  function take(id?: string) {
    if (paused() || free || camp.selected) return;
    if (!id && rescue(game)) {
      notify("Мира в команде · Tab — колония · C — смена героя");
      canvas.focus();
      save();
      return;
    }
    const p = nearest(game);
    if (!p && !id && nearby(game)) return camp.interact();
    if (!p || (id && p.id !== id)) notify("Подойдите ближе к припасам");
    else if (collect(game, p.id)) {
      notify(
        p.item === "alloy"
          ? "Сплав  +" + yieldPerBundle
          : supplies[p.item].name + "  +1",
      );
      save();
    } else notify("Отсек заполнен");
    canvas.focus();
  }
  prompt.onclick = () => take();
  function consume(item: Item) {
    if (paused() || free || camp.selected) return;
    const before = game.vitals[item];
    if (use(game, item)) {
      notify(
        supplies[item].label +
          "  +" +
          (Math.ceil(game.vitals[item]) - Math.ceil(before)),
      );
      save();
    } else notify(game.bag[item] ? "Запас уже полон" : "Нет в рюкзаке");
    canvas.focus();
  }
  const cells = items.map((item, i) => {
    const spec = supplies[item];
    const cell = document.createElement("button");
    cell.innerHTML = `<kbd>${i + 1}</kbd><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">${icons[item]}</svg><span>${spec.name}</span><strong></strong><em>/ ${stackLimit}</em>`;
    cell.style.setProperty("--tone", spec.color);
    cell.title = `Использовать · ${spec.label} +${spec.amount}`;
    cell.onclick = () => consume(item);
    element("bag").append(cell);
    const meter = document.createElement("label");
    meter.innerHTML = spec.label + "<i></i><b></b>";
    meter.style.setProperty("--tone", spec.color);
    element("vitals").append(meter);
    const count = cell.querySelector("strong")!,
      level = meter.querySelector("b")!;
    return () => {
      const value = Math.ceil(game.vitals[item]);
      if (level.textContent !== String(value)) {
        text(level, String(value));
        meter.style.setProperty("--value", value + "%");
        meter.classList.toggle("low", value <= 20);
      }
      text(count, String(game.bag[item]));
      const disabled = free || !game.bag[item] || value >= 100;
      if (cell.disabled !== disabled) cell.disabled = disabled;
    };
  });
  function update(angle: number) {
    for (const render of cells) render();
    const p = free || paused() || camp.selected ? undefined : nearest(game);
    camp.update((free && !inColony()) || paused(), !!p);
    colony.update(free, !!camp.selected, angle);
    showVein();
    const { station: s, remote } = game.world;
    text(
      element("region"),
      (remote ? "Стеклянный риф" : "Пустоши") +
        (s.flight
          ? " · Груз " + Math.ceil(s.flight) + " с"
          : s.running
            ? " · Бурение"
            : ""),
    );
    button("pump").hidden = !remote || free || !!camp.selected;
    if (remote) {
      const d = distance(game.player, rig);
      button("pump").disabled = d > 2.35 || game.ecology.east.mined === reserve;
      text(
        button("pump"),
        game.ecology.east.mined === reserve
          ? "Жила исчерпана"
          : d > 2.35
            ? "Буровая · " + Math.ceil(d) + " м"
            : s.running
              ? "P · Остановить " + Math.floor(s.progress * 100) + "%"
              : "P · Запустить буровую",
      );
    }
    const z = near(game),
      f = game.field;
    const threat = threatened(game, "west")
      ? "west"
      : threatened(game, "east")
        ? "east"
        : null;
    const lines = [];
    if (threat) {
      lines.push(
        veins[threat].name +
          " · удар через " +
          Math.ceil(3 - f[threat].charge) +
          " с",
      );
      lines.push(
        !free && threat === z && f.ammo
          ? "Q · Отогнать · " + f.ammo + " зар."
          : "Выйдите из красного круга",
      );
    }
    if (z && !free && !camp.selected) {
      if (!f.armor)
        lines.push(!f.fibers ? "T · Изучить волокна" : "T · Изучить панцирь");
      else lines.push("Броня · урон −70%");
      if (f.fibers) lines.push("V · Рез " + (f.quiet ? "мягкий" : "обычный"));
      if (f[z].repelled)
        lines.push("Страж вернётся · " + Math.ceil(f[z].repelled) + " с");
    }
    show(element("field"), lines.join("\n"));
    element("field").classList.toggle("alarm", !!threat);

    if (p)
      text(
        prompt,
        "E  ·  Взять   " +
          (p.item === "alloy" ? "сплав" : supplies[p.item].name.toLowerCase()),
      );
    const hidden =
      !p || (!button("signal").hidden && !button("signal").disabled);
    if (prompt.hidden !== hidden) prompt.hidden = hidden;
    const v = game.vitals;
    const warning =
      inside(game) && powered(game)
        ? ""
        : !v.oxygen
          ? "Нет кислорода · падает здоровье"
          : !v.water
            ? "Нет воды · падает здоровье"
            : v.oxygen <= 20
              ? "Мало кислорода · найдите баллон"
              : v.water <= 20
                ? "Мало воды · найдите водяной плод"
                : "";
    const alert =
      game.crew.mate && danger(game) && !warning
        ? "Проверьте экипаж · Tab"
        : "";
    show(notice, performance.now() < until ? message : warning || alert);
    return p;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  window.addEventListener("pagehide", save);
  return {
    get game() {
      return game;
    },
    camp,
    drill,
    simulate,
    get speed() {
      return inColony() ? colony.speed : 1;
    },
    inColony,
    order: colony.command,
    stopMining,
    paused,
    update,
    take,
    async start() {
      show(notice, "Загрузка экспедиции…");
      try {
        slot = await load();
        if (slot.game) game = slot.game;
      } catch {
        unavailable();
      }
      ready = true;
      restoreMode();
      if (!game.vitals.health) openMenu();
    },
    tick(dt: number) {
      if (game.vitals.health === 0) {
        openMenu();
        return;
      }
      elapsed += dt;
      if (elapsed >= 5) save();
    },
    setFree(value: boolean) {
      stopMining();
      camp.cancel();
      free = value;
      colony.setSpeed(1);
      if (!free) release(game, game.crew.active);
      if (free && !inColony())
        notify("Свободный обзор · Tab для возврата к персонажу");
      else until = 0;
    },
    key(code: string) {
      if (code === "KeyR" && !free && !camp.selected && !inReach(game))
        notify("Подойдите к золотистой жиле");
      if (code === "Space" && inColony()) {
        colony.setSpeed(colony.speed ? 0 : 1);
        return;
      }
      if (code === "KeyC" && game.crew.mate?.vitals.health) {
        choose(other(game));
        return;
      }
      if (code === "KeyM") return atlas();
      if (camp.key(code)) return;
      if (code === "KeyP") return pump();
      if (!free && ["KeyT", "KeyQ", "KeyV"].includes(code)) {
        const result = action(game, code);
        if (result) notify(result);
        save();
        return;
      }
      if (code === "Escape") openMenu();
      if (code === "KeyE") take();
      const index = ["Digit1", "Digit2", "Digit3"].indexOf(code);
      if (index >= 0) consume(items[index]);
    },
  };
}
