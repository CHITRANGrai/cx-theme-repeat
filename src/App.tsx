import { useEffect, useMemo, useState } from "react"
import { parseCsv } from "./csv"

type Complaint = {
  customer_id: string
  city: string
  theme: string
  comment: string
  orders_before: number
  orders_after: number
  bought_again: string
  days_to_resolve: number
  channel: string
}

const FIXES: Record<string, string> = {
  "Delivery delay": "Message the customer before day 2 of a late order, with a new date. Do not wait for them to write in.",
  "Damaged item": "Let them submit one photo in the order screen and ship the replacement the same day.",
  "Billing error": "Refund billing mistakes under ₹1,000 automatically inside 24 hours. A person reviews only the larger ones.",
  "Product quality": "Pull the SKU from the site when the same defect shows up ten times in a week.",
  "App login": "Add a one-tap sign-in recovery so a password reset is not a support ticket.",
  "Loyalty points": "Show pending points and the posting date on the order. Most of these customers still come back.",
}

export default function App() {
  const [rows, setRows] = useState<Complaint[]>([])
  const [theme, setTheme] = useState("All")
  const [outcome, setOutcome] = useState("Did not buy again")
  const [city, setCity] = useState("All")
  const [query, setQuery] = useState("")

  useEffect(() => {
    fetch("/complaints.csv")
      .then((response) => response.text())
      .then((text) => {
        const [head, ...body] = parseCsv(text)
        const index = Object.fromEntries(head.map((name, place) => [name, place]))
        setRows(body.map((cols) => ({
          customer_id: cols[index.customer_id],
          city: cols[index.city],
          theme: cols[index.theme],
          comment: cols[index.comment],
          orders_before: Number(cols[index.orders_before]),
          orders_after: Number(cols[index.orders_after]),
          bought_again: cols[index.bought_again],
          days_to_resolve: Number(cols[index.days_to_resolve]),
          channel: cols[index.channel],
        })))
      })
  }, [])

  const themes = useMemo(() => {
    const names = Array.from(new Set(rows.map((row) => row.theme)))
    return names.map((name) => {
      const group = rows.filter((row) => row.theme === name)
      const once = group.filter((row) => row.bought_again === "No").length
      return { name, count: group.length, once, rate: group.length ? once / group.length : 0 }
    }).sort((a, b) => b.rate - a.rate)
  }, [rows])

  const cities = ["All", ...Array.from(new Set(rows.map((row) => row.city))).sort()]
  const silent = rows.filter((row) => row.bought_again === "No")
  const filtered = rows.filter((row) => {
    if (theme !== "All" && row.theme !== theme) return false
    if (city !== "All" && row.city !== city) return false
    if (outcome === "Did not buy again" && row.bought_again !== "No") return false
    if (outcome === "Bought again" && row.bought_again !== "Yes") return false
    if (query && !row.comment.toLowerCase().includes(query.trim().toLowerCase())) return false
    return true
  })
  const worst = themes[0]
  const topFixes = themes.slice(0, 3)

  return (
    <main className="app">
      <p className="eyebrow">Lumen Home · complaints closed in Q1 2026</p>
      <h1>Which complaint is followed by silence</h1>
      <p className="lede">
        {rows.length.toLocaleString("en-IN")} fictional complaints, one per customer. Themes are keyword labels inside the comment, so the grouping can be checked. Bought again means at least one order after the complaint.
      </p>
      <a className="file" href="/Lumen-Complaint-Themes.xlsx">Download the Excel workbook</a>
      <section className="kpis">
        <article className="card"><span>Did not buy again</span><strong>{silent.length.toLocaleString("en-IN")}</strong></article>
        <article className="card"><span>Share of all complaints</span><strong>{rows.length ? Math.round((silent.length / rows.length) * 100) : 0}%</strong></article>
        <article className="card"><span>Highest silence rate</span><strong>{worst ? `${worst.name} · ${Math.round(worst.rate * 100)}%` : "—"}</strong></article>
      </section>
      <section className="panel theme">
        <h2>One-time rate by theme</h2>
        <p className="legend"><span><i className="swatch once" /> Did not buy again</span><span><i className="swatch again" /> Bought again</span></p>
        {themes.map((item) => (
          <div className="pair" key={item.name}>
            <span>{item.name}</span>
            <div className="stack">
              <div className="track"><i className="once" style={{ width: `${item.rate * 100}%` }} /></div>
              <span className="quiet">{Math.round(item.rate * 100)}% silent · {item.once} of {item.count}</span>
            </div>
          </div>
        ))}
      </section>
      <section className="fixes">
        {topFixes.map((item, index) => (
          <article className="panel" key={item.name}>
            <h2>{index + 1}. {item.name}</h2>
            <p>{FIXES[item.name]}</p>
          </article>
        ))}
      </section>
      <div className="filters">
        <select value={theme} onChange={(event) => setTheme(event.target.value)} aria-label="Theme">
          {["All", ...themes.map((item) => item.name)].map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={outcome} onChange={(event) => setOutcome(event.target.value)} aria-label="Outcome">
          {["Did not buy again", "Bought again", "All"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={city} onChange={(event) => setCity(event.target.value)} aria-label="City">
          {cities.map((item) => <option key={item}>{item}</option>)}
        </select>
        <input placeholder="Search the comment" value={query} onChange={(event) => setQuery(event.target.value)} />
        <span className="quiet">{filtered.length} shown</span>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr><th>Customer</th><th>Theme</th><th>Comment</th><th>After</th><th>Days</th></tr>
          </thead>
          <tbody>
            {filtered.slice(0, 80).map((row) => (
              <tr key={row.customer_id}>
                <td>{row.customer_id}<div className="quiet">{row.city} · {row.channel}</div></td>
                <td>{row.theme}</td>
                <td>{row.comment}</td>
                <td>{row.bought_again === "Yes" ? `${row.orders_after} orders` : "None"}</td>
                <td>{row.days_to_resolve}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}
