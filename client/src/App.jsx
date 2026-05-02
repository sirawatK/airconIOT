import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AirVent,
  Bell,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Droplets,
  Fan,
  Gauge,
  History,
  Minus,
  Moon,
  Power,
  RefreshCw,
  Router,
  Send,
  Server,
  Settings2,
  Snowflake,
  Thermometer,
  Wifi,
  Zap,
} from 'lucide-react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '';
const wsUrl =
  import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`;

const telemetrySeed = [
  { time: '08:00', temperature: 25.4, humidity: 61, power: 0.7, source: 'seed' },
  { time: '08:05', temperature: 25.2, humidity: 60, power: 0.7, source: 'seed' },
  { time: '08:10', temperature: 24.9, humidity: 59, power: 0.8, source: 'seed' },
  { time: '08:15', temperature: 24.6, humidity: 58, power: 0.8, source: 'seed' },
  { time: '08:20', temperature: 24.2, humidity: 57, power: 0.9, source: 'seed' },
  { time: '08:25', temperature: 23.9, humidity: 56, power: 0.8, source: 'seed' },
  { time: '08:30', temperature: 23.7, humidity: 55, power: 0.7, source: 'seed' },
  { time: '08:35', temperature: 23.6, humidity: 55, power: 0.7, source: 'seed' },
];

const modeOptions = [
  { id: 'cool', label: 'Cool', icon: Snowflake },
  { id: 'dry', label: 'Dry', icon: Droplets },
  { id: 'fan', label: 'Fan', icon: Fan },
  { id: 'auto', label: 'Auto', icon: RefreshCw },
];

const fanSpeeds = ['Low', 'Medium', 'High', 'Auto'];

function metricDelta(current, previous, unit = '') {
  const delta = current - previous;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(unit ? 1 : 0)}${unit}`;
}

function formatHumidity(value) {
  return `${Number(value).toFixed(1)}%`;
}

function createLocalTelemetry(previous, targetTemp, powerOn) {
  const now = new Date();
  const nextTemp = Math.max(
    18,
    Math.min(31, previous.temperature + (targetTemp - previous.temperature) * 0.12 + (Math.random() - 0.45) * 0.25),
  );
  const nextHumidity = Math.max(40, Math.min(78, previous.humidity + (Math.random() - 0.55) * 1.8));
  const nextPower = powerOn ? Math.max(0.3, Math.min(1.6, 0.55 + Math.abs(nextTemp - targetTemp) * 0.16)) : 0;

  return {
    time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    temperature: Number(nextTemp.toFixed(1)),
    humidity: Math.round(nextHumidity),
    power: Number(nextPower.toFixed(1)),
    source: 'client-simulator',
  };
}

function App() {
  const [powerOn, setPowerOn] = useState(true);
  const [targetTemp, setTargetTemp] = useState(23);
  const [mode, setMode] = useState('cool');
  const [fanSpeed, setFanSpeed] = useState('Auto');
  const [swing, setSwing] = useState(true);
  const [eco, setEco] = useState(false);
  const [telemetry, setTelemetry] = useState(telemetrySeed);
  const [lastCommand, setLastCommand] = useState('setTargetTemperature');
  const [deviceId, setDeviceId] = useState('ESP32_AC_01');
  const [connection, setConnection] = useState({
    api: 'checking',
    telemetry: 'client-simulator',
    azureConfigured: false,
  });
  const [events, setEvents] = useState([
    'Telemetry stream initialized',
    'Dashboard controls ready',
    'Waiting for backend status',
  ]);

  const desiredState = {
    power: powerOn,
    targetTemperature: targetTemp,
    mode,
    fanSpeed,
    swing,
    eco,
  };

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await fetch(`${apiBaseUrl}/api/status`);
        if (!response.ok) {
          throw new Error(`Status request failed: ${response.status}`);
        }

        const status = await response.json();
        if (cancelled) {
          return;
        }

        setDeviceId(status.defaultDeviceId);
        setConnection({
          api: 'connected',
          telemetry: status.telemetryConfigured ? 'azure' : 'server-simulator',
          azureConfigured: status.telemetryConfigured,
        });
        setEvents((items) => [
          `Backend connected (${status.telemetryConfigured ? 'Azure telemetry' : 'simulation telemetry'})`,
          ...items.slice(0, 5),
        ]);
      } catch (error) {
        if (cancelled) {
          return;
        }

        setConnection({
          api: 'offline',
          telemetry: 'client-simulator',
          azureConfigured: false,
        });
        setEvents((items) => [`Backend offline, using browser simulation`, ...items.slice(0, 5)]);
      }
    }

    loadStatus();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (connection.api === 'offline') {
      return undefined;
    }

    const socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      setEvents((items) => ['WebSocket connected', ...items.slice(0, 5)]);
    };

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);

      if (message.type === 'telemetry') {
        setTelemetry((items) => [...items.slice(-9), message.data]);
      }

      if (message.type === 'command') {
        setEvents((items) => [`Command acknowledged by ${message.data.result.mode}`, ...items.slice(0, 5)]);
      }

      if (message.type === 'twin') {
        setEvents((items) => [`Device twin desired state updated`, ...items.slice(0, 5)]);
      }

      if (message.type === 'error') {
        setEvents((items) => [`Telemetry error: ${message.data.message}`, ...items.slice(0, 5)]);
      }
    };

    socket.onclose = () => {
      setConnection((current) => ({
        ...current,
        telemetry: current.api === 'connected' ? 'client-simulator' : current.telemetry,
      }));
    };

    return () => {
      socket.close();
    };
  }, [connection.api]);

  useEffect(() => {
    if (connection.telemetry !== 'client-simulator') {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setTelemetry((items) => {
        const last = items[items.length - 1];
        return [...items.slice(-9), createLocalTelemetry(last, targetTemp, powerOn)];
      });
    }, 3200);

    return () => window.clearInterval(timer);
  }, [connection.telemetry, powerOn, targetTemp]);

  const latest = telemetry[telemetry.length - 1];
  const previous = telemetry[telemetry.length - 2] ?? latest;

  const chartPoints = useMemo(() => {
    const max = 32;
    const min = 18;
    return telemetry
      .map((item, index) => {
        const x = (index / Math.max(1, telemetry.length - 1)) * 100;
        const y = 100 - ((item.temperature - min) / (max - min)) * 100;
        return `${x},${Math.max(4, Math.min(96, y))}`;
      })
      .join(' ');
  }, [telemetry]);

  const sendCommand = async (command, nextState = desiredState, transport = 'method') => {
    setLastCommand(command);

    try {
      const endpoint =
        transport === 'twin'
          ? `${apiBaseUrl}/api/devices/${deviceId}/twin`
          : `${apiBaseUrl}/api/devices/${deviceId}/commands`;
      const response = await fetch(endpoint, {
        method: transport === 'twin' ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...nextState,
          methodName: 'setAirconState',
        }),
      });

      if (!response.ok) {
        throw new Error(`Command failed: ${response.status}`);
      }

      const result = await response.json();
      setEvents((items) => [`${command} sent (${result.mode})`, ...items.slice(0, 5)]);
    } catch (error) {
      setEvents((items) => [`${command} queued locally`, ...items.slice(0, 5)]);
    }
  };

  const updatePower = () => {
    const nextPower = !powerOn;
    setPowerOn(nextPower);
    sendCommand(nextPower ? 'turnOn' : 'turnOff', { ...desiredState, power: nextPower });
  };

  const updateTargetTemp = (nextTemp) => {
    setTargetTemp(nextTemp);
    sendCommand('setTargetTemperature', { ...desiredState, targetTemperature: nextTemp });
  };

  const tempPercent = ((targetTemp - 16) / 14) * 100;
  const connectionLabel =
    connection.api === 'connected'
      ? connection.azureConfigured
        ? 'Azure telemetry live'
        : 'Telemetry simulation'
      : connection.api === 'checking'
        ? 'Checking backend'
        : 'Frontend simulation';

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <AirVent size={24} />
          </div>
          <div>
            <p>Azure IoT</p>
            <h1>Aircon Control</h1>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary">
          <a className="nav-item active" href="#dashboard">
            <Gauge size={18} />
            Dashboard
          </a>
          <a className="nav-item" href="#control">
            <Settings2 size={18} />
            Control
          </a>
          <a className="nav-item" href="#pipeline">
            <Router size={18} />
            IoT Flow
          </a>
          <a className="nav-item" href="#events">
            <History size={18} />
            Events
          </a>
        </nav>

        <div className="device-chip">
          <Wifi size={18} />
          <div>
            <strong>{deviceId}</strong>
            <span>{connection.telemetry}</span>
          </div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Web-based monitoring and control</p>
            <h2>Air conditioner command center</h2>
          </div>
          <div className="status-cluster">
            <span className={`status-pill ${connection.azureConfigured ? 'online' : 'simulation'}`}>
              <CheckCircle2 size={16} />
              {connectionLabel}
            </span>
            <button className="icon-button" type="button" aria-label="Notifications">
              <Bell size={18} />
            </button>
          </div>
        </header>

        <section className="metrics-grid" id="dashboard" aria-label="Real-time telemetry">
          <MetricCard
            icon={Thermometer}
            label="Room temperature"
            value={`${latest.temperature.toFixed(1)}\u00b0C`}
            delta={metricDelta(latest.temperature, previous.temperature, '\u00b0')}
            tone="cold"
          />
          <MetricCard
            icon={Droplets}
            label="Humidity"
            value={formatHumidity(latest.humidity)}
            delta={metricDelta(latest.humidity, previous.humidity)}
            tone="water"
          />
          <MetricCard
            icon={Zap}
            label="Power usage"
            value={`${latest.power.toFixed(1)} kW`}
            delta={metricDelta(latest.power, previous.power, ' kW')}
            tone="energy"
          />
          <MetricCard icon={Activity} label="Command path" value={connection.api} delta={connection.telemetry} tone="signal" />
        </section>

        <section className="content-grid">
          <section className="panel control-panel" id="control">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Cloud-to-device command</p>
                <h3>Aircon control</h3>
              </div>
              <button
                className={`power-button ${powerOn ? 'on' : ''}`}
                type="button"
                aria-label={powerOn ? 'Turn air conditioner off' : 'Turn air conditioner on'}
                onClick={updatePower}
              >
                <Power size={20} />
              </button>
            </div>

            <div className="temperature-control">
              <button
                className="round-button"
                type="button"
                aria-label="Decrease target temperature"
                onClick={() => updateTargetTemp(Math.max(16, targetTemp - 1))}
              >
                <Minus size={20} />
              </button>
              <div className="thermostat" style={{ '--temp-percent': `${tempPercent}%` }}>
                <span>Target</span>
                <strong>{targetTemp}&deg;C</strong>
              </div>
              <button
                className="round-button"
                type="button"
                aria-label="Increase target temperature"
                onClick={() => updateTargetTemp(Math.min(30, targetTemp + 1))}
              >
                <ChevronDown className="rotate-up" size={22} />
              </button>
            </div>

            <div className="segmented-control" aria-label="Operation mode">
              {modeOptions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    className={mode === item.id ? 'selected' : ''}
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMode(item.id);
                      sendCommand(`setMode:${item.id}`, { ...desiredState, mode: item.id });
                    }}
                  >
                    <Icon size={17} />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="control-row">
              <label htmlFor="fan-speed">Fan speed</label>
              <select
                id="fan-speed"
                value={fanSpeed}
                onChange={(event) => {
                  setFanSpeed(event.target.value);
                  sendCommand(`setFanSpeed:${event.target.value}`, { ...desiredState, fanSpeed: event.target.value });
                }}
              >
                {fanSpeeds.map((speed) => (
                  <option key={speed}>{speed}</option>
                ))}
              </select>
            </div>

            <div className="toggle-grid">
              <ToggleCard
                icon={AirVent}
                label="Swing"
                active={swing}
                onClick={() => {
                  setSwing((value) => !value);
                  sendCommand('setSwing', { ...desiredState, swing: !swing });
                }}
              />
              <ToggleCard
                icon={Moon}
                label="Eco"
                active={eco}
                onClick={() => {
                  setEco((value) => !value);
                  sendCommand('setEco', { ...desiredState, eco: !eco });
                }}
              />
            </div>

            <button className="send-button" type="button" onClick={() => sendCommand('applyDesiredTwinPatch', desiredState, 'twin')}>
              <Send size={18} />
              Send desired state to IoT Hub
            </button>
          </section>

          <section className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">WebSocket stream</p>
                <h3>Temperature trend</h3>
              </div>
              <span className="live-dot">{latest.source === 'azure' ? 'Azure' : 'Live'}</span>
            </div>
            <div className="chart-wrap" role="img" aria-label="Line chart showing temperature telemetry over time">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#16a3b8" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#16a3b8" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <polyline className="grid-line" points="0,25 100,25" />
                <polyline className="grid-line" points="0,50 100,50" />
                <polyline className="grid-line" points="0,75 100,75" />
                <polygon className="chart-area" points={`0,100 ${chartPoints} 100,100`} />
                <polyline className="chart-line" points={chartPoints} />
              </svg>
            </div>
            <div className="chart-labels">
              {telemetry.slice(-5).map((item) => (
                <span key={`${item.time}-${item.temperature}`}>{item.time}</span>
              ))}
            </div>
          </section>

          <section className="panel flow-panel" id="pipeline">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Architecture flow</p>
                <h3>Device to cloud pipeline</h3>
              </div>
            </div>
            <div className="flow-map">
              <FlowNode icon={AirVent} title="Aircon" detail="UART command bridge" />
              <FlowConnector label="UART" />
              <FlowNode icon={Router} title="IoT Device" detail="ESP32 / sensor board" />
              <FlowConnector label="MQTT" />
              <FlowNode icon={Cloud} title="Azure IoT Hub" detail="Device twin + methods" strong />
              <FlowConnector label="AMQP / REST" />
              <FlowNode icon={Server} title="Node + Express" detail="API and WebSocket gateway" />
            </div>
          </section>

          <section className="panel event-panel" id="events">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">System events</p>
                <h3>Recent activity</h3>
              </div>
            </div>
            <ol className="event-list">
              {[`Command ${lastCommand} ready`, ...events].map((item, index) => (
                <li key={`${item}-${index}`}>
                  <span>{index === 0 ? 'Now' : `${index * 2}m`}</span>
                  <p>{item}</p>
                </li>
              ))}
            </ol>
          </section>
        </section>
      </section>
    </main>
  );
}

function MetricCard({ icon: Icon, label, value, delta, tone }) {
  return (
    <article className={`metric-card ${tone}`}>
      <div className="metric-icon">
        <Icon size={20} />
      </div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{delta}</span>
      </div>
    </article>
  );
}

function ToggleCard({ icon: Icon, label, active, onClick }) {
  return (
    <button className={`toggle-card ${active ? 'active' : ''}`} type="button" onClick={onClick}>
      <Icon size={19} />
      <span>{label}</span>
      <i aria-hidden="true" />
    </button>
  );
}

function FlowNode({ icon: Icon, title, detail, strong = false }) {
  return (
    <article className={`flow-node ${strong ? 'strong' : ''}`}>
      <Icon size={22} />
      <strong>{title}</strong>
      <span>{detail}</span>
    </article>
  );
}

function FlowConnector({ label }) {
  return (
    <div className="flow-connector">
      <span>{label}</span>
    </div>
  );
}

export default App;
