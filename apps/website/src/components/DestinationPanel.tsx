import type { ViewerControls } from "../scene-host.ts";
import { useEffect, useId, useState, useRef, useLayoutEffect } from "react";
import type { DestinationPanelModel, PanelBlock } from "../destination-panel.ts";
import { readable, readableUnit } from "../readable.ts";
import { bindStyles } from "../styles/bind-styles.ts";
import { useTabList } from "../use-tab-list.ts";
import { LiveFrameRateSignal } from "./FrameRateSignal.tsx";
import { ShareButton } from "./ShareButton.tsx";
import { Icon } from "./ui/Icon.tsx";
import { TabBar } from "./ui/TabBar.tsx";
import styles from "./Destination.module.css";

const cx = bindStyles(styles);

/* The orb is drawn for the kinds the stylesheet paints; anything else keeps the neutral body. */
const ORB_KINDS = new Set(["gas-giant", "ice-giant", "marker", "rocky", "super-earth"]);

/* A tile is a fixed width, so a value that spells a word out is set smaller rather than clipped. */
const metricLength = (value: string): "long" | "longest" | undefined =>
  value.length > 14 ? "longest" : value.length > 9 ? "long" : undefined;

const PanelBlockView = ({ block }: { block: PanelBlock }) => {
  switch (block.type) {
    case "facts":
      return (
        <dl className={cx("facts")}>
          {block.facts.map((fact) => (
            <div key={fact.label} className={cx("fact")} data-tone={fact.tone}>
              <dt>{readable(fact.label)}</dt>
              <dd>
                <strong>
                  {typeof fact.value === "string" ? readable(fact.value) : fact.value}
                  {fact.unit ? <span className={cx("fact-unit")}> {fact.unit}</span> : null}
                </strong>
                {fact.detail ? (
                  <small>
                    {typeof fact.detail === "string" ? readable(fact.detail) : fact.detail}
                  </small>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "bodies":
      return (
        <div className={cx("group")}>
          {block.label ? <h3 className={cx("group-label")}>{readable(block.label)}</h3> : null}
          <ul className={cx("bodies")}>
            {block.bodies.map((body) => {
              const contents = (
                <>
                  <span
                    className={cx("orb")}
                    data-kind={body.kind && ORB_KINDS.has(body.kind) ? body.kind : undefined}
                    aria-hidden="true"
                  />
                  <span className={cx("body-copy")}>
                    <strong>{body.name}</strong>
                    {body.meta ? <small>{readable(body.meta)}</small> : null}
                  </span>
                  {body.status ? (
                    <small className={cx("body-status")}>{readable(body.status)}</small>
                  ) : body.onSelect ? (
                    <Icon className={cx("body-go")} name="arrow-right" size={16} />
                  ) : null}
                </>
              );
              return (
                <li key={body.id}>
                  {body.onSelect ? (
                    <button
                      className={cx("body")}
                      type="button"
                      onClick={body.onSelect}
                      aria-label={`Visit ${body.name}`}
                    >
                      {contents}
                    </button>
                  ) : (
                    <span className={cx("body")}>{contents}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      );
    case "custom":
      return (
        <div className={cx("group")}>
          {block.label ? <h3 className={cx("group-label")}>{readable(block.label)}</h3> : null}
          {block.content}
        </div>
      );
    case "status":
      return (
        <p className={cx("status")} data-tone={block.tone} role="status">
          {readable(block.text)}
        </p>
      );
  }
};

interface DestinationPanelProps {
  host: ViewerControls | null;
  model: DestinationPanelModel;
  summary: string;
  note: string;
}

/*
 * WHAT IS KNOWN — one instrument, whatever the destination is.
 *
 * Four headline readings, then everything else grouped into tabs, so a moon system with six
 * sections costs exactly as much screen as a black hole with one. On a wide screen it is an
 * inspector down the right edge; on a phone it is the lower part of the destination sheet.
 */
export const DestinationPanel = ({ host, model, summary, note }: DestinationPanelProps) => {
  const [expanded, setExpanded] = useState(false);
  const drawerId = useId();
  const [requested, setRequested] = useState("");
  const tabs = model.tabs;
  const active = tabs.find((tab) => tab.id === requested) ?? tabs[0];
  useEffect(() => {
    if (requested && !tabs.some((tab) => tab.id === requested)) setRequested("");
  }, [requested, tabs]);
  const drawer = useRef<HTMLDivElement>(null);
  const previousTab = useRef(active?.id);
  useLayoutEffect(() => {
    if (previousTab.current !== active?.id && requested === active?.id) {
      drawer.current?.scrollIntoView({ block: "start", inline: "nearest" });
    }
    previousTab.current = active?.id;
  }, [requested, active?.id]);
  const tabList = useTabList({
    label: `${model.title} sections`,
    list: "destination",
    onSelect: setRequested,
    value: active?.id ?? "",
    values: tabs.map((tab) => tab.id),
  });
  const tabbed = tabs.length > 1;

  return (
    <aside
      className={cx("panel")}
      data-testid="telemetry"
      aria-label={model.label}
      data-expanded={expanded}
    >
      <h2 className="visually-hidden">{model.title}</h2>

      <dl className={cx("metrics")}>
        {model.metrics.map((metric) => (
          <div key={metric.label} className={cx("metric")}>
            <dt>{readable(metric.label)}</dt>
            <dd data-length={metricLength(metric.value)}>
              {readable(metric.value)}
              {metric.unit ? (
                <small>
                  {typeof metric.unit === "string" ? readableUnit(metric.unit) : metric.unit}
                </small>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>

      {note ? <p className={cx("panel-note")}>{readable(note)}</p> : null}

      <div className={cx("panel-bar")}>
        <button
          className={cx("panel-toggle")}
          type="button"
          aria-expanded={expanded}
          aria-controls={drawerId}
          onClick={() => setExpanded((open) => !open)}
        >
          Details
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} />
        </button>
        <ShareButton />
      </div>
      <div ref={drawer} className={cx("panel-drawer")} id={drawerId} data-testid="panel-drawer">
        {tabbed ? (
          <TabBar
            api={tabList}
            items={tabs.map((tab) => ({ count: tab.count, id: tab.id, label: tab.label }))}
            onSelect={setRequested}
          />
        ) : null}

        {active ? (
          <div
            key={active.id}
            className={cx("panel-body")}
            data-testid="panel-body"
            {...(tabbed ? tabList.panelProps(active.id) : {})}
          >
            {active.id === tabs[0]?.id ? (
              <div className={cx("panel-about")}>
                <p>{summary}</p>
              </div>
            ) : null}
            {active.blocks.map((block, index) => (
              <PanelBlockView key={`${block.type}-${String(index)}`} block={block} />
            ))}
          </div>
        ) : null}

        <footer className={cx("panel-foot")}>
          <p>{typeof model.footer === "string" ? readable(model.footer) : model.footer}</p>
          <LiveFrameRateSignal host={host} />
        </footer>
      </div>
    </aside>
  );
};
