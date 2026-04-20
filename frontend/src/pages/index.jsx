import { useState, useContext } from "react";
import { Web3Context } from "../context/Web3Context";

export default function IndexPage() {
  const { verifyCertificateOnChain } = useContext(Web3Context) || {};
  const [inputHash, setInputHash] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    if (!inputHash.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const data = await verifyCertificateOnChain(inputHash.trim());
      setResult({
        valid: data[5],
        studentId: data[0],
        fullName: data[1],
        major: data[2],
        ipfsHash: data[3],
        mintedAt: new Date(Number(data[4]) * 1000).toISOString(),
      });
    } catch (err) {
      setResult({ valid: false, error: "Không tìm thấy chứng chỉ hoặc lỗi kết nối." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #0f0f1a; color: #e0e0e0; font-family: 'Segoe UI', sans-serif; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
      <div style={s.page}>
        <nav style={s.nav}>
          <div style={s.navLogo}>
            <span style={{ fontSize: 22 }}>🎓</span>
            <span style={s.navTitle}>CertChain</span>
          </div>
          <a href="/admin" style={s.navLink}>Trang Admin →</a>
        </nav>

        <div style={s.hero}>
          <div style={s.heroBadge}>Powered by Blockchain Sepolia</div>
          <h1 style={s.heroTitle}>Tra cứu Chứng chỉ</h1>
          <p style={s.heroSub}>Xác minh tính hợp lệ của bằng cấp một cách minh bạch và tức thì trên Blockchain</p>
        </div>

        <div style={s.searchWrap}>
          <div style={s.searchCard}>
            <label style={s.searchLabel}>Nhập mã băm (Hash) chứng chỉ</label>
            <div style={s.searchRow}>
              <input
                value={inputHash}
                onChange={(e) => setInputHash(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                placeholder="0x... hoặc Qm... (IPFS hash)"
                style={s.input}
              />
              <button onClick={handleVerify} disabled={loading || !inputHash.trim()}
                style={{ ...s.btn, opacity: loading || !inputHash.trim() ? 0.5 : 1 }}>
                {loading ? "Đang kiểm tra..." : "Xác minh"}
              </button>
            </div>
            <p style={s.hint}>Mã băm được cung cấp bởi trường đại học hoặc nhà tuyển dụng nhận từ ứng viên.</p>
          </div>
        </div>

        {loading && (
          <div style={s.center}>
            <div style={s.spinner} />
            <span style={{ color: "#888", fontSize: 14, marginLeft: 12 }}>Đang truy vấn Smart Contract Sepolia...</span>
          </div>
        )}

        {result && !loading && (
          <div style={{ ...s.resultWrap, animation: "fadeIn 0.4s ease" }}>
            {result.valid ? (
              <>
                <div style={{ ...s.banner, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)" }}>
                  <span style={{ fontSize: 24 }}>✅</span>
                  <div>
                    <div style={{ color: "#22c55e", fontWeight: 700, fontSize: 16 }}>Chứng chỉ Hợp lệ</div>
                    <div style={{ color: "#86efac", fontSize: 13 }}>Đã được xác thực trên Blockchain Sepolia</div>
                  </div>
                </div>
                <div style={s.certCard}>
                  <div style={s.certTop}>
                    <div style={s.avatar}>
                      {result.fullName?.split(" ").slice(-2).map((w) => w[0]).join("").toUpperCase()}
                    </div>
                    <div>
                      <div style={s.certName}>{result.fullName}</div>
                      <div style={s.certBadge}>{result.major}</div>
                    </div>
                  </div>
                  <div style={s.certGrid}>
                    {[
                      { label: "Mã sinh viên", value: result.studentId },
                      { label: "Ngành học", value: result.major },
                      { label: "IPFS Hash", value: result.ipfsHash },
                      { label: "Ngày cấp", value: result.mintedAt ? new Date(result.mintedAt).toLocaleDateString("vi-VN") : "—" },
                    ].map(({ label, value }) => (
                      <div key={label} style={s.certField}>
                        <div style={s.fieldLabel}>{label}</div>
                        <div style={s.fieldValue}>{value || "—"}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div style={{ ...s.banner, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
                <span style={{ fontSize: 24 }}>❌</span>
                <div>
                  <div style={{ color: "#ef4444", fontWeight: 700, fontSize: 16 }}>Không hợp lệ</div>
                  <div style={{ color: "#fca5a5", fontSize: 13 }}>{result.error || "Không tìm thấy chứng chỉ"}</div>
                </div>
              </div>
            )}
          </div>
        )}

        {!result && !loading && (
          <div style={s.empty}>
            <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.2 }}>🔍</div>
            <p style={{ color: "#555", fontSize: 14 }}>Nhập mã băm để tra cứu chứng chỉ</p>
          </div>
        )}

        <div style={s.stats}>
          {[
            { icon: "🔗", label: "Mạng", value: "Sepolia Testnet" },
            { icon: "⛓", label: "Contract", value: "0x308c...3355" },
            { icon: "🛡", label: "Bảo mật", value: "On-chain" },
          ].map(({ icon, label, value }) => (
            <div key={label} style={s.statCard}>
              <div style={{ fontSize: 24, marginBottom: 8 }}>{icon}</div>
              <div style={{ color: "#555", fontSize: 12, marginBottom: 4 }}>{label}</div>
              <div style={{ color: "#e0e0e0", fontSize: 13, fontWeight: 600 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const s = {
  page: { minHeight: "100vh", background: "#0f0f1a", paddingBottom: 60 },
  nav: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 40px", borderBottom: "1px solid #1e1e2e", background: "rgba(15,15,26,0.9)", backdropFilter: "blur(10px)", position: "sticky", top: 0, zIndex: 10 },
  navTitle: { fontSize: 18, fontWeight: 700, color: "#fff", marginLeft: 8 },
  navLink: { color: "#6366f1", fontSize: 14, textDecoration: "none", fontWeight: 500 },
  hero: { textAlign: "center", padding: "60px 20px 40px" },
  heroBadge: { display: "inline-block", background: "rgba(99,102,241,0.15)", color: "#818cf8", border: "1px solid rgba(99,102,241,0.3)", borderRadius: 20, padding: "4px 14px", fontSize: 12, fontWeight: 600, marginBottom: 20, letterSpacing: 1 },
  heroTitle: { fontSize: 42, fontWeight: 800, color: "#fff", marginBottom: 16, letterSpacing: -1 },
  heroSub: { fontSize: 16, color: "#666", maxWidth: 500, margin: "0 auto" },
  searchWrap: { maxWidth: 680, margin: "0 auto", padding: "0 20px" },
  searchCard: { background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 16, padding: 28 },
  searchLabel: { display: "block", fontSize: 14, fontWeight: 600, color: "#a0a0c0", marginBottom: 12 },
  searchRow: { display: "flex", gap: 10 },
  input: { flex: 1, padding: "12px 16px", background: "#0f0f1a", border: "1px solid #2a2a4a", borderRadius: 10, fontSize: 14, color: "#e0e0e0", fontFamily: "monospace", outline: "none" },
  btn: { padding: "12px 24px", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: "pointer", whiteSpace: "nowrap" },
  hint: { marginTop: 10, fontSize: 12, color: "#444" },
  center: { display: "flex", justifyContent: "center", alignItems: "center", padding: 40 },
  spinner: { width: 22, height: 22, borderRadius: "50%", border: "2px solid #2a2a4a", borderTopColor: "#6366f1", animation: "spin 0.8s linear infinite" },
  resultWrap: { maxWidth: 680, margin: "24px auto", padding: "0 20px" },
  banner: { display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", borderRadius: 12, marginBottom: 16 },
  certCard: { background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 16, overflow: "hidden" },
  certTop: { display: "flex", alignItems: "center", gap: 16, padding: "20px 24px", borderBottom: "1px solid #2a2a4a" },
  avatar: { width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 18, color: "#fff" },
  certName: { fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 4 },
  certBadge: { display: "inline-block", background: "rgba(99,102,241,0.2)", color: "#818cf8", fontSize: 12, padding: "3px 10px", borderRadius: 20 },
  certGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", padding: "0 24px" },
  certField: { padding: "14px 0", borderBottom: "1px solid #1e1e2e" },
  fieldLabel: { fontSize: 11, color: "#555", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  fieldValue: { fontSize: 14, color: "#e0e0e0", fontWeight: 500 },
  empty: { textAlign: "center", padding: "60px 0" },
  stats: { display: "flex", justifyContent: "center", gap: 16, maxWidth: 680, margin: "40px auto", padding: "0 20px", flexWrap: "wrap" },
  statCard: { background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 12, padding: "20px 28px", textAlign: "center", flex: 1, minWidth: 140 },
};
