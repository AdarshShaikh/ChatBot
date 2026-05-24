import { Activity, Clock, Gauge, Server, TriangleAlert, Zap } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

const percent = (value) => `${Math.round(value * 100)}%`;

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-md border border-stone-200 bg-white p-4">
      <div className="flex items-center gap-2 text-sm text-stone-500">
        <Icon size={16} /> {label}
      </div>
      <div className="mt-2 text-2xl font-semibold text-stone-950">{value}</div>
    </div>
  );
}

export default function Dashboard({ metrics }) {
  if (!metrics) return null;

  return (
    <section className="border-t border-stone-200 bg-stone-50 p-4">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Stat icon={Activity} label="Requests" value={metrics.totalRequests} />
          <Stat icon={Gauge} label="Success" value={percent(metrics.successRate)} />
          <Stat icon={TriangleAlert} label="Errors" value={percent(metrics.errorRate)} />
          <Stat icon={Clock} label="Avg latency" value={`${metrics.averageLatency}ms`} />
          <Stat icon={Zap} label="RPM" value={metrics.throughputPerMinute.toFixed(2)} />
          <Stat icon={Server} label="Tokens" value={metrics.tokenUsage.total} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-md border border-stone-200 bg-white p-4 lg:col-span-2">
            <h2 className="mb-3 text-sm font-semibold text-stone-800">Requests and errors</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.timeline}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="time" tickFormatter={(value) => new Date(value).toLocaleTimeString()} />
                  <YAxis allowDecimals={false} />
                  <Tooltip labelFormatter={(value) => new Date(value).toLocaleString()} />
                  <Area type="monotone" dataKey="requests" stroke="#059669" fill="#a7f3d0" />
                  <Area type="monotone" dataKey="errors" stroke="#dc2626" fill="#fecaca" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-md border border-stone-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-stone-800">Latency</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.timeline}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="time" tickFormatter={(value) => new Date(value).toLocaleTimeString()} />
                  <YAxis />
                  <Tooltip labelFormatter={(value) => new Date(value).toLocaleString()} />
                  <Line type="monotone" dataKey="avgLatency" stroke="#2563eb" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
