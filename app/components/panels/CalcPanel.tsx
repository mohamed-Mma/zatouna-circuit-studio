"use client";

import React, { useState } from "react";
import {
  batteryRuntime,
  buckEstimate,
  capacitorEnergy,
  capacitorReactance,
  colorsFromResistor,
  convertUnit,
  frequencyFromPeriod,
  fromPrefix,
  inductorEnergy,
  inductorReactance,
  logicGate,
  parallelResistance,
  periodFromFrequency,
  powerOf,
  pwmValues,
  rcTimeConstant,
  regulatorLoss,
  resistorFromColors,
  RESISTOR_COLORS,
  rlTimeConstant,
  seriesResistance,
  settleTime,
  toPrefix,
  truthTable,
  unitGroups,
  type LogicGate,
} from "../../engine/calculators";

const input = "w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs outline-none focus:border-cyan-400";
const card = "rounded-xl border border-slate-700 bg-slate-950/60 p-2.5 space-y-1.5";
const btn = "px-2 py-1 rounded-lg bg-cyan-600 text-white text-[11px] font-bold";
const out = "font-mono text-[11px] text-cyan-300";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={card}>
      <h3 className="text-[11px] font-extrabold text-cyan-400">{title}</h3>
      {children}
    </div>
  );
}

export default function CalcPanel() {
  const [series, setSeries] = useState("220, 330, 1000");
  const [parallel, setParallel] = useState("1000, 1000");
  const [powerV, setPowerV] = useState("5");
  const [powerI, setPowerI] = useState("0.02");
  const [capF, setCapF] = useState("100");
  const [capHz, setCapHz] = useState("50");
  const [indH, setIndH] = useState("10");
  const [indHz, setIndHz] = useState("50");
  const [rcR, setRcR] = useState("1000");
  const [rcC, setRcC] = useState("100");
  const [battMah, setBattMah] = useState("2000");
  const [battMa, setBattMa] = useState("200");
  const [freq, setFreq] = useState("1000");
  const [pwmV, setPwmV] = useState("5");
  const [pwmDuty, setPwmDuty] = useState("40");
  const [band, setBand] = useState<number[]>([1, 0, 2, 10]);
  const [gate, setGate] = useState<LogicGate>("AND");
  const [regVin, setRegVin] = useState("12");
  const [regVout, setRegVout] = useState("5");
  const [regA, setRegA] = useState("0.5");
  const [convValue, setConvValue] = useState("1000");
  const [convFrom, setConvFrom] = useState("mA");
  const [convTo, setConvTo] = useState("A");
  const [prefixValue, setPrefixValue] = useState("4.7");
  const [prefix, setPrefix] = useState("k");

  const num = (v: string) => Number(v.replace(",", ".")) || 0;
  const list = (v: string) => v.split(/[,;\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const groups = unitGroups();

  return (
    <div className="grid grid-cols-2 gap-2">
      <Card title="مقاومات على التوالي">
        <input className={input} value={series} onChange={(e) => setSeries(e.target.value)} />
        <div className={out}>{seriesResistance(list(series)).toFixed(2)} Ω</div>
      </Card>

      <Card title="مقاومات على التوازي">
        <input className={input} value={parallel} onChange={(e) => setParallel(e.target.value)} />
        <div className={out}>{parallelResistance(list(parallel)).toFixed(2)} Ω</div>
      </Card>

      <Card title="حساب القدرة">
        <div className="flex gap-1">
          <input className={input} value={powerV} onChange={(e) => setPowerV(e.target.value)} placeholder="V" />
          <input className={input} value={powerI} onChange={(e) => setPowerI(e.target.value)} placeholder="A" />
        </div>
        <div className={out}>{powerOf(num(powerV), num(powerI)).toFixed(3)} W</div>
      </Card>

      <Card title="مكثف (مقاومة + طاقة)">
        <div className="flex gap-1">
          <input className={input} value={capF} onChange={(e) => setCapF(e.target.value)} placeholder="µF" />
          <input className={input} value={capHz} onChange={(e) => setCapHz(e.target.value)} placeholder="Hz" />
        </div>
        <div className={out}>
          Xc = {capacitorReactance(num(capF) * 1e-6, num(capHz)).toFixed(1)} Ω · E = {capacitorEnergy(num(capF) * 1e-6, 5).toFixed(4)} J
        </div>
      </Card>

      <Card title="ملف حث">
        <div className="flex gap-1">
          <input className={input} value={indH} onChange={(e) => setIndH(e.target.value)} placeholder="mH" />
          <input className={input} value={indHz} onChange={(e) => setIndHz(e.target.value)} placeholder="Hz" />
        </div>
        <div className={out}>
          Xl = {inductorReactance(num(indH) * 1e-3, num(indHz)).toFixed(1)} Ω · E = {inductorEnergy(num(indH) * 1e-3, 1).toFixed(4)} J
        </div>
      </Card>

      <Card title="ثابت الزمن RC / RL">
        <div className="flex gap-1">
          <input className={input} value={rcR} onChange={(e) => setRcR(e.target.value)} placeholder="R Ω" />
          <input className={input} value={rcC} onChange={(e) => setRcC(e.target.value)} placeholder="C µF" />
        </div>
        <div className={out}>
          τ = {rcTimeConstant(num(rcR), num(rcC) * 1e-6).toFixed(4)} s · 99% ={" "}
          {settleTime(rcTimeConstant(num(rcR), num(rcC) * 1e-6)).toFixed(3)} s
        </div>
        <div className="text-[10px] opacity-60">RL: τ = {rlTimeConstant(num(rcC) * 1e-3, num(rcR)).toExponential(2)} s (L بـ mH)</div>
      </Card>

      <Card title="عمر البطارية">
        <div className="flex gap-1">
          <input className={input} value={battMah} onChange={(e) => setBattMah(e.target.value)} placeholder="mAh" />
          <input className={input} value={battMa} onChange={(e) => setBattMa(e.target.value)} placeholder="mA" />
        </div>
        <div className={out}>{batteryRuntime(num(battMah), num(battMa)).toFixed(1)} ساعة</div>
      </Card>

      <Card title="التردد والزمن الدوري">
        <input className={input} value={freq} onChange={(e) => setFreq(e.target.value)} placeholder="Hz" />
        <div className={out}>
          T = {periodFromFrequency(num(freq)).toExponential(3)} s · f = {frequencyFromPeriod(periodFromFrequency(num(freq))).toFixed(1)} Hz
        </div>
      </Card>

      <Card title="PWM">
        <div className="flex gap-1">
          <input className={input} value={pwmV} onChange={(e) => setPwmV(e.target.value)} placeholder="V" />
          <input className={input} value={pwmDuty} onChange={(e) => setPwmDuty(e.target.value)} placeholder="%" />
        </div>
        <div className={out}>
          {pwmValues(num(pwmV), num(pwmDuty) / 100).average.toFixed(2)} V · {pwmValues(num(pwmV), num(pwmDuty) / 100).code255}/255
        </div>
      </Card>

      <Card title="كود ألوان المقاومة">
        <div className="flex gap-1">
          {band.map((value, i) => (
            <select
              key={i}
              value={value}
              onChange={(e) => {
                const next = [...band];
                next[i] = Number(e.target.value);
                setBand(next);
              }}
              className={input}
            >
              {RESISTOR_COLORS.map((c, idx) => (
                <option key={c.color} value={idx}>{c.color}</option>
              ))}
            </select>
          ))}
        </div>
        <div className={out}>
          {resistorFromColors(band)?.ohms ?? 0} Ω ± {resistorFromColors(band)?.tolerance ?? 0}%
        </div>
        <div className="text-[10px] opacity-60">
          ألوان 4.7kΩ: {colorsFromResistor(4700)?.map((i) => RESISTOR_COLORS[i].color).join(" - ")}
        </div>
      </Card>

      <Card title="بوابات منطقية">
        <select className={input} value={gate} onChange={(e) => setGate(e.target.value as LogicGate)}>
          {(["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"] as LogicGate[]).map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <div className="text-[10px] font-mono grid grid-cols-2 gap-0.5">
          {truthTable(gate).map((row, i) => (
            <span key={i}>
              {row.a ? 1 : 0}
              {gate === "NOT" ? "" : ` ${row.b ? 1 : 0}`} → {logicGate(gate, row.a, row.b) ? 1 : 0}
            </span>
          ))}
        </div>
      </Card>

      <Card title="منظم الجهد">
        <div className="flex gap-1">
          <input className={input} value={regVin} onChange={(e) => setRegVin(e.target.value)} placeholder="Vin" />
          <input className={input} value={regVout} onChange={(e) => setRegVout(e.target.value)} placeholder="Vout" />
          <input className={input} value={regA} onChange={(e) => setRegA(e.target.value)} placeholder="A" />
        </div>
        <div className={out}>
          فقد {regulatorLoss(num(regVin), num(regVout), num(regA)).watts.toFixed(2)} W · كفاءة{" "}
          {(regulatorLoss(num(regVin), num(regVout), num(regA)).efficiency * 100).toFixed(0)}%
        </div>
        <div className="text-[10px] opacity-60">
          باك: {buckEstimate(num(regVin), num(regVout), num(regA)).inputCurrent.toFixed(3)} A من المصدر
        </div>
      </Card>

      <Card title="محول الوحدات">
        <div className="flex gap-1">
          <input className={input} value={convValue} onChange={(e) => setConvValue(e.target.value)} />
          <select className={input} value={convFrom} onChange={(e) => setConvFrom(e.target.value)}>
            {Object.entries(groups).flatMap(([group, units]) =>
              units.map((u) => (
                <option key={`${group}-${u}`} value={u}>{u}</option>
              ))
            )}
          </select>
          <select className={input} value={convTo} onChange={(e) => setConvTo(e.target.value)}>
            {Object.entries(groups).flatMap(([group, units]) =>
              units.map((u) => (
                <option key={`to-${group}-${u}`} value={u}>{u}</option>
              ))
            )}
          </select>
        </div>
        <div className={out}>{convertUnit(num(convValue), convFrom, convTo)?.toPrecision(6) ?? "وحدات مختلفة"}</div>
      </Card>

      <Card title="بادئات هندسية">
        <div className="flex gap-1">
          <input className={input} value={prefixValue} onChange={(e) => setPrefixValue(e.target.value)} />
          <select className={input} value={prefix} onChange={(e) => setPrefix(e.target.value)}>
            {["p", "n", "µ", "m", "", "k", "M", "G"].map((p) => (
              <option key={p || "u"} value={p}>{p || "وحدة"}</option>
            ))}
          </select>
        </div>
        <div className={out}>
          {fromPrefix(num(prefixValue), prefix)} → {toPrefix(fromPrefix(num(prefixValue), prefix)).text}
        </div>
      </Card>

      <div className="col-span-2 text-center">
        <span className={`${btn} inline-block opacity-80`}>كل الحسابات بتتحدث لحظيًا</span>
      </div>
    </div>
  );
}
