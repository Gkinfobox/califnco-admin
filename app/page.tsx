// @ts-nocheck

"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { auth, db } from "../lib/firebase";

const STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled"];
const COLORS = { placed: "#f59e0b", confirmed: "#2563eb", shipped: "#4f46e5", delivered: "#16a34a", cancelled: "#dc2626", pending: "#f59e0b", active: "#16a34a", rejected: "#dc2626" };
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

const badge = (s) => ({ background: COLORS[s] || "#6b7280", color: "#fff", padding: "2px 10px", borderRadius: 12, fontSize: 12 });
const card = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: 16, marginBottom: 12 };
const btn = { padding: "6px 14px", borderRadius: 6, border: "none", cursor: "pointer", color: "#fff" };

export default function Home() {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) { setAdmin(null); setChecking(false); return; }
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists() && snap.data().role === "admin") {
        setAdmin(user);
      } else {
        setError("This account is not an admin.");
        await signOut(auth);
      }
      setChecking(false);
    });
  }, []);

  const login = async (e) => {
    e.preventDefault();
    setError("");
    try { await signInWithEmailAndPassword(auth, email, password); }
    catch (err) { setError(err.message); }
  };

  if (checking) return <p style={{ padding: 24 }}>Loading...</p>;

  if (!admin) {
    return (
      <div style={{ maxWidth: 360, margin: "80px auto", padding: 24 }}>
        <h2>Califnco Admin</h2>
        <form onSubmit={login}>
          <input style={{ width: "100%", padding: 10, marginBottom: 12 }} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input style={{ width: "100%", padding: 10, marginBottom: 12 }} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button style={{ ...btn, background: "#2563eb", width: "100%", padding: 10 }}>Login</button>
        </form>
        {error && <p style={{ color: "red" }}>{error}</p>}
      </div>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const [tab, setTab] = useState("orders");
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 16, fontFamily: "sans-serif", color: "#111" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ flex: 1 }}>Califnco Admin</h2>
        <button style={{ ...btn, background: "#6b7280" }} onClick={() => signOut(auth)}>Logout</button>
      </div>
      <div style={{ marginBottom: 16 }}>
        {["orders", "dealers","service"].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            style={{ ...btn, marginRight: 8, background: tab === t ? "#2563eb" : "#9ca3af", textTransform: "capitalize" }}>{t}</button>
        ))}
      </div>
     {tab === "orders" ? <Orders /> : tab === "dealers" ? <Dealers /> : <Service />}
    </div>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    return onSnapshot(collection(db, "orders"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9));
      setOrders(list);
    });
  }, []);

  return (
    <>
      <p style={{ color: "#6b7280" }}>Live: {orders.length} orders (updates without refresh)</p>
      {orders.map((o) => (
        <div key={o.id} style={card}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <b>#{o.id.slice(0, 6).toUpperCase()}</b>
            <span style={badge(o.status)}>{(o.status || "").toUpperCase()}</span>
            <span style={{ color: "#6b7280" }}>{o.userName} ({o.userRole})</span>
            <span style={{ flex: 1 }} />
            <b>{inr(o.total)}</b>
            <select value={o.status} onChange={(e) => updateDoc(doc(db, "orders", o.id), { status: e.target.value })}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div style={{ marginTop: 8, fontSize: 14 }}>
            {(o.items || []).map((i, k) => <div key={k}>{i.name} x {i.qty}</div>)}
          </div>
          <div style={{ marginTop: 8, fontSize: 13, color: "#6b7280" }}>
            {o.address?.text} • {o.phone} • {o.paymentMethod}
          </div>
        </div>
      ))}
    </>
  );
}

function Dealers() {
  const [dealers, setDealers] = useState([]);
  useEffect(() => {
    const q = query(collection(db, "users"), where("role", "==", "dealer"));
    return onSnapshot(q, (snap) => setDealers(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, []);
  const setStatus = (id, status) => updateDoc(doc(db, "users", id), { status });

  return (
    <>
      {dealers.length === 0 && <p>No dealers yet.</p>}
      {dealers.map((d) => (
        <div key={d.id} style={{ ...card, display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <b>{d.name}</b>
            <div style={{ fontSize: 13, color: "#6b7280" }}>{d.email} • {d.phone}</div>
          </div>
          <span style={badge(d.status)}>{(d.status || "").toUpperCase()}</span>
          {d.status !== "active" && <button style={{ ...btn, background: "#16a34a" }} onClick={() => setStatus(d.id, "active")}>Approve</button>}
          {d.status !== "rejected" && <button style={{ ...btn, background: "#dc2626" }} onClick={() => setStatus(d.id, "rejected")}>Reject</button>}
        </div>
      ))}
    </>
  );
}

function Service() {
  const [list, setList] = useState([]);
  useEffect(() => {
    return onSnapshot(collection(db, "serviceBookings"), (snap) => {
      const l = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      l.sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9));
      setList(l);
    });
  }, []);
  const STATUS = ["requested", "scheduled", "completed", "cancelled"];
  return (
    <>
      {list.length === 0 && <p>No service requests yet.</p>}
      {list.map((b) => (
        <div key={b.id} style={card}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <b>{b.type}</b>
            <span style={{ color: "#6b7280" }}>{b.userName} • {b.phone}</span>
            <span style={{ flex: 1 }} />
            <select value={b.status} onChange={(e) => updateDoc(doc(db, "serviceBookings", b.id), { status: e.target.value })}>
              {STATUS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div style={{ marginTop: 8, fontSize: 13, color: "#6b7280" }}>
            {b.date?.toDate ? b.date.toDate().toLocaleDateString("en-IN") : ""} • {b.address} {b.notes ? "• " + b.notes : ""}
          </div>
        </div>
      ))}
    </>
  );
}