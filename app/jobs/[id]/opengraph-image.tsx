import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { jobShare } from "@/lib/job-share";
import { jobForShare } from "@/lib/job-share-server";

// The picture under a shared job link (owner, 23 Dec 2026: in Messenger a job link was a bare address with no picture,
// "looks like spam"). A clear card: the MarketplacePH logo, WE'RE HIRING, the job, the employer, place and pay.
// Only an ACTIVE post's public words; never the employer's contact details.
export const alt = "Job opening on MarketplacePH Jobs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BLUE = "#0b4fd1", DARK = "#0a2a6b", ORANGE = "#f97316";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [logo, job] = await Promise.all([
    readFile(join(process.cwd(), "assets/og/marketplaceph-wordmark.png"), "base64"),
    jobForShare(id).catch(() => null),
  ]);
  const s = job ? jobShare(job) : null;
  const chip = (text: string, bg: string, fg: string) => (
    <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: bg, color: fg, fontSize: 30, fontWeight: 700 }}>{text}</div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(135deg, #ffffff 0%, #eef4ff 55%, #fff1e6 100%)", padding: "44px 60px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <img src={`data:image/png;base64,${logo}`} width={288} height={129} />
          <div style={{ display: "flex", padding: "14px 30px", borderRadius: 999, background: ORANGE, color: "#ffffff", fontSize: 38, fontWeight: 800, letterSpacing: 2 }}>
            {"WE'RE HIRING"}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          <div style={{ display: "flex", fontSize: s && s.job.length > 40 ? 64 : 76, fontWeight: 800, color: DARK, lineHeight: 1.08 }}>
            {s ? s.job : "Jobs near you"}
          </div>
          <div style={{ display: "flex", marginTop: 18, fontSize: 38, color: BLUE, fontWeight: 700 }}>
            {s ? s.company : "Find work or hire on MarketplacePH"}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 28 }}>
            {s?.place ? chip(s.place, "#ffffff", DARK) : null}
            {s?.pay ? chip(s.pay, "#e7f6ec", "#166534") : null}
            {s?.type ? chip(s.type, "#ffffff", DARK) : null}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `4px solid ${BLUE}`, paddingTop: 20, fontSize: 30, color: DARK }}>
          <div style={{ display: "flex", fontWeight: 700 }}>Apply on MarketplacePH.com/jobs</div>
          <div style={{ display: "flex", color: "#475569" }}>Part of the FLAME PH ecosystem</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
