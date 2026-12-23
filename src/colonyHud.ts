import { routine } from "./autonomy";
import {
  blocked,
  cancel,
  enqueue,
  mineOrder,
  nextSupply,
  noRoute,
  promote,
} from "./jobs";
import {
  danger,
  member,
  names,
  other,
  pod,
  rescueReach,
  maxJobs,
  type Id,
  type Job,
  type Order,
} from "./crew";
import { distance, specs, stored, capacity, covered } from "./base";
import { veins, reserve, zones } from "./ecology";
import { pickups, supplies, type Game } from "./survival";

const el = (name: string) => document.getElementById(name)!;
const button = (id: string) => el(id) as HTMLButtonElement;
function write(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}
function title(j: Job) {
  if (j.type === "build") return specs[j.kind].name;
  if (j.type === "mine") return veins[j.zone].name + " · " + j.remaining;
  const supply = pickups.find((p) => p.id === j.id)?.item;
  return supply && supply !== "alloy"
    ? supplies[supply].name + " → склад"
    : "Доставка";
}
export function colonyHud(
  canvas: HTMLCanvasElement,
  current: () => Game,
  save: () => void,
  notify: (s: string) => void,
  choose: (id: Id) => void,
  open: () => void,
) {
  let speed = 1;
  function setSpeed(value: number) {
    speed = value > 1 && danger(current()) ? 1 : value;
    canvas.focus();
  }
  function command(order: Order) {
    if (order.type === "haul" && !current().base.sites.depot)
      notify("Сначала постройте склад");
    else if (enqueue(current(), order)) save();
    else notify("Задание уже есть или очередь заполнена");
    canvas.focus();
  }
  button("signal").onclick = open;
  button("partner").onclick = () => choose(other(current()));
  const people = ([0, 1] as const).map((id) => {
    const b = button("person" + id);
    b.onclick = () => choose(id);
    return b;
  });
  const rates = [0, 1, 2, 4];
  const speeds = rates.map((n) => {
    const b = button("speed" + n);
    b.onclick = () => setSpeed(n);
    return b;
  });
  for (const id of zones) button(id).onclick = () => command(mineOrder(id));
  button("haul").onclick = () => {
    const p = nextSupply(current());
    if (p) command({ type: "haul", id: p.id, carrying: false });
  };
  const rows = Array.from({ length: maxJobs }, (_, index) => {
    const row = document.createElement("div");
    row.innerHTML =
      '<div><b></b><small></small></div><button title="На первое место" aria-label="На первое место">↑</button><button title="Отменить задание" aria-label="Отменить задание">×</button>';
    const [up, remove] = row.querySelectorAll("button");
    function change(urgent: boolean) {
      const g = current(),
        j = g.crew.jobs[index];
      if (!j) return;
      if (urgent) promote(g, j);
      else {
        if (j.type === "haul" && j.carrying) notify("Припас остался в рюкзаке");
        cancel(g, j);
      }
      save();
      canvas.focus();
    }
    up.onclick = () => change(true);
    remove.onclick = () => change(false);
    el("orders").append(row);
    return {
      row,
      up,
      label: row.querySelector("b")!,
      status: row.querySelector("small")!,
    };
  });
  function update(free: boolean, planning: boolean, angle: number) {
    const g = current(),
      { mate, jobs, active } = g.crew;
    const colony = free && !!mate;
    const landing = pod(g);
    const signal = button("signal");
    signal.hidden = !landing || planning || free;
    if (landing) {
      const d = distance(landing, g.player);
      const bearing =
        Math.atan2(landing.x - g.player.x, landing.z - g.player.z) - angle;
      const direction = ["↓", "↘", "→", "↗", "↑", "↖", "←", "↙"][
        ((Math.round((bearing * 4) / Math.PI) % 8) + 8) % 8
      ];
      signal.disabled = d > rescueReach;
      write(
        signal,
        d <= rescueReach
          ? "E · Открыть капсулу"
          : direction + " Капсула · " + Math.ceil(d) + " м",
      );
    }
    const partner = button("partner");
    partner.hidden = !mate || free || planning;
    if (mate) {
      const task = jobs.find((j) => j.worker === other(g));
      partner.disabled = !mate.vitals.health;
      write(
        partner,
        names[other(g)] +
          " · " +
          (!mate.vitals.health
            ? "Нет связи"
            : task
              ? title(task)
              : routine(mate.player).status) +
          (mate.vitals.health ? "  · C" : ""),
      );
    }
    write(
      el("mode"),
      free
        ? mate
          ? "Колония"
          : "Свободный обзор"
        : mate
          ? names[active]
          : "Персонаж",
    );
    el("colony").hidden = !colony || planning;
    document.body.classList.toggle("colony", colony);
    if (!colony || planning) return;
    speeds.forEach((b, i) => {
      b.disabled = i > 1 && danger(g);
      b.setAttribute("aria-pressed", String(rates[i] === speed));
    });
    people.forEach((b, i) => {
      const id = i as Id,
        v = member(g, id)!.vitals;
      b.disabled = !v.health;
      b.setAttribute("aria-pressed", String(active === id));
      write(b.querySelector("b")!, names[id]);
      write(
        b.querySelector("small")!,
        v.health
          ? "O₂ " +
              Math.ceil(v.oxygen) +
              " · Вода " +
              Math.ceil(v.water) +
              " · Здр. " +
              Math.ceil(v.health)
          : id === 0
            ? "Погиб"
            : "Погибла",
      );
    });
    for (const id of zones) {
      const count = reserve - g.ecology[id].mined;
      const b = button(id);
      b.disabled =
        jobs.length === maxJobs ||
        covered(g, id) ||
        !count ||
        jobs.some((j) => j.type === "mine" && j.zone === id);
      write(
        b,
        (id === "west" ? "Запад" : "Восток") +
          " · " +
          (covered(g, id)
            ? "закрыта"
            : count
              ? "+" + Math.min(count, 4)
              : "пусто"),
      );
    }
    const haul = button("haul");
    haul.disabled =
      jobs.length === maxJobs || !nextSupply(g) || stored(g) >= capacity;
    write(
      haul,
      !g.base.sites.depot
        ? "Доставка · нужен склад"
        : stored(g) >= capacity
          ? "Склад заполнен"
          : "Доставить припас на склад",
    );
    el("empty").hidden = !!jobs.length;
    rows.forEach(({ row, up, label, status }, i) => {
      const j = jobs[i];
      row.hidden = !j;
      if (!j) return;
      up.disabled = i === 0;
      write(label, title(j));
      const reason = blocked(g, j) || (noRoute(j) ? "Нет пути" : "");
      write(
        status,
        reason ||
          (j.worker === null
            ? "В очереди"
            : names[j.worker] +
              " · " +
              (j.progress
                ? Math.floor(j.progress * 100) + "%"
                : j.type === "haul" && j.carrying
                  ? "Доставка"
                  : "В пути")),
      );
    });
  }
  return {
    update,
    command,
    setSpeed,
    get speed() {
      return speed;
    },
  };
}
