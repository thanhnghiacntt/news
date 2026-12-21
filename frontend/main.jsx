import DOMPurify from "dompurify";
import { createPortal } from "react-dom";
import React, {
  useState as state,
  useEffect as effect,
  useRef as ref,
  useContext,
  createContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Home,
  Search,
  Menu,
  SunMoon,
  User,
  ChevronDown,
  Newspaper,
  LayoutDashboard,
  MessagesSquare,
  Images,
  Users,
  ChartColumn,
  History,
  Settings,
  FolderTree,
  ShieldCheck,
  ListTree,
  PenLine,
  Bookmark,
  ArrowUpRight,
  LogOut,
  Clock3,
  Bell,
  Plus,
  Check,
  Upload,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import "./style.css";
import "./extras.css";
const C = createContext(),
  ctx = () => useContext(C),
  by = (a, id) => a?.find((x) => x.id == id),
  dt = (t) =>
    t
      ? new Date(t).toLocaleString("vi-VN", {
          dateStyle: "short",
          timeStyle: "short",
        })
      : "—",
  num = (n) => (n || 0).toLocaleString("vi-VN"),
  age = (p) => {
    let m = Math.floor((Date.now() - new Date(p.published)) / 60000);
    return m < 60
      ? Math.max(1, m) + " phút trước"
      : m < 1440
        ? Math.floor(m / 60) + " giờ trước"
        : dt(p.published);
  },
  toggle = (a, i) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]),
  states = {
    draft: "Bản nháp",
    pending: "Chờ kiểm duyệt",
    approved: "Đã phê duyệt",
    scheduled: "Đã lên lịch",
    published: "Đã xuất bản",
    revision: "Yêu cầu chỉnh sửa",
    rejected: "Đã từ chối",
    withdrawn: "Đã thu hồi",
    trash: "Thùng rác",
    hidden: "Đã ẩn",
    spam: "Spam",
  },
  roles = { admin: "Quản trị viên", reader: "Độc giả", editor: "Kiểm duyệt" },
  nav = {
    dashboard: "Tổng quan",
    posts: "Bài viết",
    comments: "Bình luận",
    categories: "Danh mục",
    menus: "Menu",
    media: "Thư viện",
    users: "Người dùng",
    rights: "Phân quyền",
    reports: "Báo cáo",
    logs: "Nhật ký",
    settings: "Cấu hình",
  },
  icons = [
    LayoutDashboard,
    Newspaper,
    MessagesSquare,
    FolderTree,
    ListTree,
    Images,
    Users,
    ShieldCheck,
    ChartColumn,
    History,
    Settings,
  ],
  blocks = {
    hot: "Tin nóng",
    feature: "Tiêu điểm",
    picked: "Tin nổi bật",
    latest: "Dòng tin mới",
    sections: "Theo chuyên mục",
    banner: "Thông báo",
  },
  go = (t) => (location.hash = t),
  arr = (o) => Object.entries(o || {}),
  empty = <p className="panel">Chưa có dữ liệu phù hợp.</p>;
let notify = () => {};
async function api(a, b = {}) {
  let form = b instanceof FormData,
    r = await fetch("/api/" + a, {
      method: "POST",
      headers: {
        "X-CSRFToken":
          document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] || "",
        ...(!form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? b : JSON.stringify(b),
    }),
    z = await r.json().catch(() => ({ error: "Lỗi máy chủ " + r.status }));
  if (!r.ok) throw Error(z.error || "Yêu cầu không thành công");
  return z;
}
window.onunhandledrejection = (e) => {
  notify(e.reason.message || "Không thể kết nối");
  e.preventDefault();
};
function useData(action, body = {}, key = "") {
  let [data, set] = state(),
    [err, error] = state("");
  effect(() => {
    let ok = true;
    set(null);
    error("");
    api(action, body)
      .then((d) => {
        if (ok) set(d);
      })
      .catch((e) => {
        if (ok) error(e.message);
      });
    return () => (ok = false);
  }, [action, key]);
  return [
    data,
    err ? (
      <p className="panel">
        {err} <a href="#home">Trang chủ</a>
      </p>
    ) : (
      <div className="load">Đang tải…</div>
    ),
    set,
  ];
}
function Input({ label, v, set, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input
        {...props}
        type={type}
        value={v ?? ""}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function Pick({ options, v, set, title }) {
  return (
    <select
      aria-label={title || "Lựa chọn"}
      value={v ?? ""}
      onChange={(e) => set(e.target.value)}
    >
      {arr(options).map(([k, n]) => (
        <option key={k} value={k}>
          {n}
        </option>
      ))}
    </select>
  );
}
function Tick({ t, v, set }) {
  return (
    <label>
      <input
        type="checkbox"
        checked={!!v}
        onChange={(e) => set(e.target.checked)}
      />{" "}
      {t}
    </label>
  );
}
function Fields({ obj, set, labels }) {
  return arr(labels).map(([k, t]) => (
    <Input key={k} label={t} v={obj[k]} set={(v) => set({ ...obj, [k]: v })} />
  ));
}
function Panel({ title, children }) {
  return (
    <div className="panel">
      {title && <h3>{title}</h3>}
      {children}
    </div>
  );
}
function Badge({ s }) {
  return (
    <span
      className={
        "badge " +
        ({ pending: "s1", approved: "s5", published: "s5", rejected: "s6" }[
          s
        ] || "")
      }
    >
      {states[s]}
    </span>
  );
}
function Dialog({ title, children, close, wide }) {
  let el = ref();
  effect(() => {
    el.current.showModal();
  }, []);
  return (
    <dialog
      ref={el}
      style={wide ? { width: "min(95vw,900px)" } : {}}
      onCancel={close}
    >
      <div className="between">
        <h2>{title}</h2>
        <button className="flat" onClick={close}>
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Table({ cols, rows, render }) {
  return (
    <Panel>
      <table>
        <thead>
          <tr>
            {cols.split("|").map((n, i) => (
              <th key={i}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={x.id || i}>
              {render(x, i).map((t, j) => (
                <td key={j}>{t}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && empty}
    </Panel>
  );
}
function Brand() {
  let { site } = ctx();
  return (
    <a className="brand" href="#home">
      {site.logo ? <img width="40" src={site.logo} /> : <i />}
      {site.name || "Nhịp Việt"}
    </a>
  );
}
function Tools() {
  let { me, refresh, cms, theme, setTheme } = ctx(),
    [open, set] = state(false);
  return (
    <div className="row">
      <button title="Giao diện" className="flat" onClick={() => set(true)}>
        <SunMoon />
      </button>
      {open && (
        <Dialog title="Giao diện" close={() => set(false)}>
          <div className="row">
            {["Hệ thống", "Sáng", "Tối"].map((n, i) => (
              <button
                key={i}
                className={theme == i ? "primary" : ""}
                onClick={() => {
                  setTheme(i);
                  localStorage.theme = i;
                  set(false);
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {me ? (
        <>
          {me.role != "reader" && !cms && (
            <a href="#cms/dashboard" className="badge">
              CMS
            </a>
          )}
          <a href="#profile" className="avatar" title={me.name}>
            <User /> <span className="desktop">{me.name}</span>
          </a>
          <button
            className="flat"
            title="Đăng xuất"
            onClick={async () => {
              await api("logout");
              go("home");
              refresh();
            }}
          >
            <LogOut />
          </button>
        </>
      ) : (
        <>
          <a className="desktop" href="#register">
            Đăng ký
          </a>
          <a className="primary action" href="#login">
            Đăng nhập
          </a>
        </>
      )}
    </div>
  );
}
function Links({ items = [], parent = null }) {
  const { cats } = ctx();
  return items
    .filter(
      (x) =>
        !x.hide &&
        x.parent == parent &&
        (!x.url.startsWith("#cat/") || by(cats, x.url.split("/")[1])?.enabled),
    )
    .map((x) => (
      <div key={x.id}>
        <a target={x.blank ? "_blank" : undefined} rel="noopener" href={x.url}>
          {x.name}
          {items.some((y) => y.parent == x.id) && <ChevronDown />}
        </a>
        {items.some((y) => y.parent == x.id) && (
          <div className="drop">
            <Links items={items} parent={x.id} />
          </div>
        )}
      </div>
    ));
}
function Header() {
  let { menus, cats } = ctx(),
    [show, set] = state(false);
  return (
    <>
      <header className="wrap">
        <div className="row">
          <Brand />
          <span className="date">
            {new Date().toLocaleDateString("vi-VN", { dateStyle: "full" })}
          </span>
        </div>
        <div className="row">
          <a href="#search">
            <Search /> <span className="desktop">Tìm kiếm</span>
          </a>
          <Tools />
        </div>
      </header>
      <nav>
        <div className="wrap nav">
          <a href="#home">
            <Home />
          </a>
          <a href="#latest">Mới nhất</a>
          <Links items={menus.header} />
          <button className="flat" onClick={() => set(true)}>
            <Menu />
          </button>
        </div>
      </nav>
      {show && (
        <Dialog title="Chuyên mục" close={() => set(false)}>
          <div className="drawer" onClick={() => set(false)}>
            <Links items={menus.mobile} />
            <Links items={menus.extra} />
            <a href="#profile">Tài khoản</a>
          </div>
        </Dialog>
      )}
    </>
  );
}
function Footer() {
  let { site, menus } = ctx();
  return (
    <footer>
      <div className="wrap">
        <Brand />
        <p>
          {site.about || "Tin tức và góc nhìn về Việt Nam"} · {site.contact}
        </p>
        <div className="row">
          <Links items={menus.footer} />
          <a href="#info">Giới thiệu</a>
          <a href="#terms">Điều khoản sử dụng</a>
          <a href="#privacy">Chính sách bảo mật</a>
          <a href="#rules">Quy định bình luận</a>
          {/^https?:/.test(site.social) && (
            <a href={site.social}>Mạng xã hội</a>
          )}
        </div>
        <p>
          © {new Date().getFullYear()} {site.name}
        </p>
      </div>
    </footer>
  );
}
function Pic({ p, cls = "" }) {
  return (
    <img className={cls} src={p.image || "/0.jpg"} alt={p.caption || p.title} />
  );
}
function Section({ t, h }) {
  return (
    <div className="between section">
      <h2>{t}</h2>
      {h && <a href={h}>Xem tất cả →</a>}
    </div>
  );
}
function Story({ p, k = "story", q = "" }) {
  let { cat } = ctx(),
    i = p.title.toLowerCase().indexOf(q.toLowerCase());
  return (
    <a className={k} href={"#read/" + p.id}>
      <Pic p={p} />
      <div>
        <span className="label">{cat(p.cats[0])}</span>
        <h3>
          {q && i >= 0 ? (
            <>
              {p.title.slice(0, i)}
              <mark>{p.title.slice(i, i + q.length)}</mark>
              {p.title.slice(i + q.length)}
            </>
          ) : (
            p.title
          )}
        </h3>
        {k == "story" && <p>{p.intro}</p>}
        <small>
          {age(p)}
          {k == "story" &&
            " · " +
              p.author +
              " · " +
              num(p.views) +
              " lượt xem · " +
              p.count +
              " bình luận"}
        </small>
      </div>
    </a>
  );
}
function Cards({ a }) {
  return (
    <div className="grid">
      {a.map((p) => (
        <Story key={p.id} p={p} k="card" />
      ))}
    </div>
  );
}
function Feed() {
  let { posts, cats, cat, site } = ctx(),
    [limit, set] = state(8),
    [rank, sort] = state("views");
  if (!posts.length)
    return (
      <Panel title="Chưa có tin đã xuất bản">
        <a href="#login">Đăng nhập quản trị</a>
      </Panel>
    );
  let a = posts.find((p) => p.star) || posts[0],
    hot = posts.find((p) => p.hot) || a,
    rest = posts.filter((p) => p !== a),
    layout = site.layout || Object.keys(blocks).map((k) => ({ k })),
    items = {
      hot: (
        <div className="hot">
          <b>●　TIN NÓNG</b>│<a href={"#read/" + hot.id}>{hot.title}</a>
          <small className="desktop" style={{ marginLeft: "auto" }}>
            {age(hot)}
          </small>
        </div>
      ),
      feature: (
        <div className="hero">
          <a className="lead" href={"#read/" + a.id}>
            <Pic p={a} />
            <span className="label">{cat(a.cats[0])}</span>
            <h1>{a.title}</h1>
            <p>{a.intro}</p>
            <small>
              {age(a)}　·　{a.author}　·　{num(a.views)} lượt xem　·　{a.count}{" "}
              bình luận
            </small>
          </a>
          <div className="rail">
            <h2>Tin mới nhất</h2>
            {rest.slice(0, 4).map((p) => (
              <Story k="story mini" key={p.id} p={p} />
            ))}
          </div>
        </div>
      ),
      picked: rest.length > 4 && (
        <>
          <Section t="Tin nổi bật" h="#latest" />
          <Cards a={rest.slice(4, 8)} />
        </>
      ),
      latest: (
        <div className="hero">
          <div>
            <Section t="Dòng tin mới" />
            {posts.slice(0, limit).map((p) => (
              <Story key={p.id} p={p} />
            ))}
            {posts.length > limit && (
              <button onClick={() => set(limit + 8)}>Xem thêm</button>
            )}
          </div>
          <div>
            <Section t="Được quan tâm" />
            {arr({ views: "Đọc nhiều", count: "Bình luận nhiều" }).map(
              ([k, n]) => (
                <button
                  key={k}
                  className={rank == k ? "primary" : ""}
                  onClick={() => sort(k)}
                >
                  {n}
                </button>
              ),
            )}
            {[...posts]
              .sort((a, b) => b[rank] - a[rank])
              .slice(0, 6)
              .map((p, i) => (
                <a className="story" key={p.id} href={"#read/" + p.id}>
                  <h2 className="muted">0{i + 1}</h2>
                  <b>{p.title}</b>
                </a>
              ))}
          </div>
        </div>
      ),
      sections: cats
        .filter((c) => !c.parent && c.enabled)
        .map((c) => {
          let x = posts.filter((p) => p.cats.includes(c.id));
          return x.length ? (
            <div key={c.id}>
              <Section t={c.name} h={"#cat/" + c.id} />
              <Cards a={x.slice(0, 4)} />
            </div>
          ) : null;
        }),
      banner: site.banner && <Panel>{site.banner}</Panel>,
    };
  return layout
    .filter((x) => !x.hide)
    .map(({ k }) => <React.Fragment key={k}>{items[k]}</React.Fragment>);
}
function Browse() {
  let { posts, cats, cat, id, page } = ctx(),
    [q, Q] = state(""),
    [c, C] = state(page == "cat" ? id : ""),
    [who, W] = state(""),
    [days, D] = state(0),
    [sort, S] = state("new"),
    [limit, L] = state(10);
  let a = posts.filter(
    (p) =>
      (!c || p.cats.some((i) => i == c || by(cats, i)?.parent == c)) &&
      (!who || who == p.author) &&
      (!+days || Date.now() - new Date(p.published) < days * 86400000) &&
      [p.title, p.intro, p.tags]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (sort == "views") a.sort((x, y) => y.views - x.views);
  if (sort == "match")
    a.sort((x, y) => +y.title.includes(q) - x.title.includes(q));
  return (
    <>
      <p>
        <a href="#home">Trang chủ</a> / Tin tức
      </p>
      <h1>{c ? cat(c) : page == "search" ? "Tìm kiếm" : "Mới nhất"}</h1>
      <p>{by(cats, c)?.meta.desc}</p>
      <div className="row">
        {cats
          .filter((x) => x.parent == c)
          .map((x) => (
            <a key={x.id} href={"#cat/" + x.id}>
              {x.name}
            </a>
          ))}
      </div>
      <input
        list="keys"
        placeholder="Tìm tin tức…"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      <datalist id="keys">
        {posts.map((p) => (
          <option key={p.id}>{p.title}</option>
        ))}
      </datalist>
      <div className="row tabs">
        <Pick
          v={c}
          set={C}
          options={{
            "": "Tất cả chuyên mục",
            ...Object.fromEntries(cats.map((x) => [x.id, x.name])),
          }}
        />
        <Pick
          v={who}
          set={W}
          options={{
            "": "Tác giả",
            ...Object.fromEntries(posts.map((p) => [p.author, p.author])),
          }}
        />
        <Pick
          v={days}
          set={D}
          options={{
            0: "Mọi thời điểm",
            1: "24 giờ",
            7: "7 ngày",
            30: "30 ngày",
          }}
        />
        <Pick
          v={sort}
          set={S}
          options={{ new: "Mới nhất", match: "Liên quan", views: "Đọc nhiều" }}
        />
      </div>
      <b>{a.length} kết quả</b>
      {a.slice(0, limit).map((p) => (
        <Story key={p.id} p={p} q={q} />
      ))}
      {!a.length
        ? empty
        : a.length > limit && (
            <button onClick={() => L(limit + 10)}>Xem thêm</button>
          )}
    </>
  );
}
// Chuẩn hóa dấu sau khi giải mã các thực thể HTML, không sửa dữ liệu lưu trữ.
function vietnameseHtml(html) {
  const fragment = DOMPurify.sanitize(html || "", {
    RETURN_DOM_FRAGMENT: true,
  });
  fragment.normalize();
  const nodes = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode;
    node.data = node.data.normalize("NFC");
  }
  const wrapper = document.createElement("div");
  wrapper.append(fragment);
  return wrapper.innerHTML;
}
function Article({ p, size = 19 }) {
  let { cat } = ctx();
  return (
    <article>
      <div className="row">
        {p.cats.map((i) => (
          <a className="label" key={i} href={"#cat/" + i}>
            {cat(i)}
          </a>
        ))}
      </div>
      <h1>{p.title}</h1>
      <h3>{p.sub}</h3>
      <small>
        {p.author} · {dt(p.published)} · {num(p.views)} lượt xem ·{" "}
        {Math.max(1, Math.ceil((p.body || "").split(" ").length / 220))} phút
        đọc
      </small>
      <p className="sapo">{p.intro}</p>
      {p.image && (
        <>
          <Pic p={p} cls="cover" />
          <figcaption>{p.caption}</figcaption>
        </>
      )}
      <div
        className="prose"
        style={{ fontSize: size }}
        dangerouslySetInnerHTML={{ __html: vietnameseHtml(p.body) }}
      />
      {p.video?.startsWith("https://") && <video controls src={p.video} />}
      <p>{p.tags}</p>
    </article>
  );
}
function Read() {
  let { id, me, posts, refresh, saved } = ctx(),
    [data, wait, set] = useData("read", { id, visit: true }, id),
    [size, F] = state(19),
    [text, T] = state(""),
    [reply, R] = state(null),
    [sort, S] = state(false);
  if (!data) return wait;
  let { post: p, comments: a } = data;
  async function act(action, b) {
    if (!me) return go("login");
    let res = await api(action, b);
    set(await api("read", { id }));
    if (action == "comment") {
      T("");
      R(null);
      notify(states[res.state]);
    } else if (action == "report") notify("Đã báo cáo");
  }
  function tree(i = null) {
    return a
      .filter((c) => (by(a, c.parent) ? c.parent : null) == i)
      .sort((x, y) => (sort ? y.likes - x.likes : 0))
      .map((c) => (
        <div className="comment" key={c.id}>
          <b>{c.name}</b> <small>{dt(c.created)}</small>{" "}
          {c.state != "approved" && <Badge s={c.state} />}
          <p>{c.text}</p>
          <button className="flat" onClick={() => act("like", { id: c.id })}>
            Thích {c.likes}
          </button>
          <button
            className="flat"
            onClick={() => {
              if (!me) return go("login");
              R(c);
              document.querySelector("#message")?.focus();
            }}
          >
            Trả lời
          </button>
          <button className="flat" onClick={() => act("report", { id: c.id })}>
            Báo cáo
          </button>
          {me?.id == c.uid && (
            <>
              <button
                onClick={() => {
                  let text = prompt("Chỉnh sửa", c.text);
                  if (text) act("comment", { id: c.id, story: id, text });
                }}
              >
                Sửa
              </button>
              <button
                onClick={() =>
                  confirm("Xóa bình luận?") &&
                  act("removeComment", { id: c.id })
                }
              >
                Xóa
              </button>
            </>
          )}
          {tree(c.id)}
        </div>
      ));
  }
  return (
    <article>
      <div className="row">
        <a href="#home">← Trang chủ</a>
        <button onClick={() => F(Math.max(14, size - 2))}>A−</button>
        <button onClick={() => F(size + 2)}>A+</button>
        <button onClick={() => copy(location.href)}>Sao chép</button>
        <button
          onClick={() =>
            navigator.share
              ? navigator.share({ url: location.href }).catch(() => {})
              : copy(location.href)
          }
        >
          Chia sẻ
        </button>
        <button
          onClick={async () => {
            if (!me) return go("login");
            await api("bookmark", { id });
            refresh();
          }}
        >
          <Bookmark /> {saved.includes(+id) ? "Đã lưu" : "Lưu bài"}
        </button>
      </div>
      <Article p={p} size={size} />
      {p.comments && (
        <>
          <Section
            t={
              "Bình luận (" +
              a.filter((c) => c.state == "approved").length +
              ")"
            }
          />
          {me ? (
            <>
              {reply && (
                <button onClick={() => R(null)}>Trả lời {reply.name} ✕</button>
              )}
              <textarea
                id="message"
                placeholder="Chia sẻ ý kiến của bạn…"
                value={text}
                onChange={(e) => T(e.target.value)}
              />
              <button
                className="primary"
                onClick={() =>
                  act("comment", { text, parent: reply?.id, story: id })
                }
              >
                Gửi bình luận
              </button>
            </>
          ) : (
            <a className="badge" href="#login">
              Đăng nhập để bình luận
            </a>
          )}{" "}
          <button onClick={() => S(!sort)}>
            {sort ? "Nổi bật" : "Mới nhất"} ⇅
          </button>
          {tree()}
        </>
      )}
      <Section t="Tin liên quan" />
      {posts
        .filter((x) => x.id != id && x.cats.some((i) => p.cats.includes(i)))
        .slice(0, 4)
        .map((x) => (
          <Story key={x.id} p={x} />
        ))}
    </article>
  );
}
async function copy(t) {
  try {
    await navigator.clipboard.writeText(t);
    notify("Đã sao chép");
  } catch {
    prompt("Sao chép", t);
  }
}

function Auth() {
  let { page, parts, refresh, site } = ctx(),
    [b, set] = state({}),
    [busy, B] = state(false),
    title = {
      login: "Đăng nhập",
      register: "Đăng ký",
      forgot: "Quên mật khẩu",
      verify: "Xác minh email",
      reset: "Đặt lại mật khẩu",
    }[page];
  function input(k, t, type = "text") {
    return (
      <Input
        v={b[k]}
        label={t}
        type={type}
        set={(v) => set({ ...b, [k]: v })}
        required
      />
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (b.repeat !== undefined && b.password != b.repeat)
      return notify("Mật khẩu chưa khớp");
    B(true);
    try {
      let res = await api(page, { ...b, id: parts[1], token: parts.at(-1) });
      if (page == "login" || (page == "register" && !res.verify)) {
        await refresh();
        go(res.role && res.role != "reader" ? "cms/dashboard" : "home");
      } else {
        notify(
          page == "forgot" || res.verify
            ? "Vui lòng kiểm tra email"
            : "Đã cập nhật",
        );
        go("login");
      }
    } finally {
      B(false);
    }
  }
  return (
    <form className="panel auth" onSubmit={submit}>
      <Brand />
      <h1>{title}</h1>
      {page == "register" && (
        <>
          {input("full", "Họ và tên")}
          {input("name", "Tên hiển thị")}
        </>
      )}
      {!["verify", "reset"].includes(page) && input("email", "Email", "email")}
      {!["verify", "forgot"].includes(page) &&
        input("password", "Mật khẩu", "password")}
      {["register", "reset"].includes(page) &&
        input("repeat", "Xác nhận mật khẩu", "password")}
      {page == "register" && (
        <label>
          <input type="checkbox" required /> Đồng ý{" "}
          <a href="#terms">điều khoản sử dụng</a>
        </label>
      )}
      <button disabled={busy} className="primary">
        {busy ? "Đang xử lý…" : title}
      </button>
      <p className="between">
        {page == "login" ? (
          <>
            {site.registration !== false && <a href="#register">Đăng ký</a>}
            <a href="#forgot">Quên mật khẩu?</a>
          </>
        ) : (
          <a href="#login">Đăng nhập</a>
        )}
      </p>
    </form>
  );
}
function Account() {
  let { me, posts, saved, mutate } = ctx(),
    [a, w] = useData("mine"),
    [n, N] = state(me.name),
    [b, B] = state({});
  return (
    <>
      <h1>Tài khoản cá nhân</h1>
      <div className="dual">
        <Panel title={me.email}>
          <Input label="Tên hiển thị" v={n} set={N} />
          <button onClick={() => mutate("profile", { name: n })}>
            Cập nhật
          </button>
          <Input
            label="Mật khẩu hiện tại"
            type="password"
            v={b.current}
            set={(v) => B({ ...b, current: v })}
          />
          <Input
            type="password"
            label="Mật khẩu mới"
            v={b.password}
            set={(v) => B({ ...b, password: v })}
          />
          <button
            onClick={async () => {
              await mutate("password", b);
              B({});
            }}
          >
            Đổi mật khẩu
          </button>
        </Panel>
        <Panel title="Thông báo">
          {a?.notices.map((x) => (
            <p key={x.id}>
              {dt(x.created)} · {x.text}
            </p>
          ))}
          {!a?.notices.length && empty}
        </Panel>
        <Panel title="Bài đã lưu">
          {posts
            .filter((p) => saved.includes(p.id))
            .map((p) => (
              <Story key={p.id} p={p} k="story mini" />
            ))}
          {!saved.length && empty}
        </Panel>
        <Panel title="Bình luận">
          {a?.comments.map((x) => (
            <p key={x.id}>
              <a href={"#read/" + x.story}>{x.text}</a> <Badge s={x.state} />{" "}
              {x.reason}
            </p>
          ))}
        </Panel>
      </div>
    </>
  );
}
function Side() {
  let { page, me, compact, toggleSide } = ctx();
  return (
    <aside>
      <Brand />
      <small>TÒA SOẠN　/　CMS</small>
      {arr(nav).map(([k, v], i) => {
        let Icon = icons[i];
        return me.role == "admin" || [0, 1, 2, 5, 8].includes(i) ? (
          <a
            className={
              page == k || (k == "posts" && ["review", "write"].includes(page))
                ? "on"
                : ""
            }
            key={k}
            href={"#cms/" + k}
          >
            <Icon />　{v}
          </a>
        ) : null;
      })}
      <button className="flat mobile" onClick={toggleSide}>
        Đóng
      </button>
    </aside>
  );
}
function Stats() {
  let { desk: d, cats, me, page } = ctx(),
    [kind, K] = state("visits"),
    [days, D] = state("7"),
    [from, A] = state(""),
    [to, B] = state(""),
    a = d.items,
    c = d.comments,
    metrics = {
      "Tổng bài viết": a.length,
      "Đã xuất bản": a.filter((p) => p.online).length,
      "Chờ kiểm duyệt": a.filter((p) => p.state == "pending").length,
      "Bản nháp": a.filter((p) => p.state == "draft").length,
      "Người dùng": d.users?.length ?? new Set(a.map((p) => p.uid)).size,
      "Bình luận": c.length,
      "Chờ duyệt bình luận": c.filter((x) => x.state == "pending").length,
      "Lượt xem": a.reduce((s, p) => s + p.views, 0),
    },
    kinds = {
      visits: "Lượt xem",
      posts: "Bài viết",
      comments: "Bình luận",
      authors: "Tác giả",
      categories: "Chuyên mục",
      states: "Trạng thái",
      review: "Kiểm duyệt",
      ...(d.users ? { users: "Người dùng" } : {}),
    };
  let date = (t) => new Date(t).toLocaleDateString("sv-SE"),
    end = days == "range" && to ? to : date(Date.now()),
    start =
      days == "range"
        ? from || "2000-01-01"
        : days == "month"
          ? end.slice(0, 8) + "01"
          : date(Date.now() - (+days - 1) * 86400000),
    inside = (t) => date(t) >= start && date(t) <= end,
    rows = {};
  function add(k, v = 1) {
    rows[k] = (rows[k] || 0) + v;
  }
  if (kind == "visits")
    d.visits.filter((x) => inside(x.date)).forEach((x) => add(x.date, x.total));
  else if (["users", "comments", "review"].includes(kind))
    (kind == "users" ? d.users : c)
      .filter((x) => inside(x.created))
      .forEach((x) =>
        add(kind == "review" ? states[x.state] : date(x.created)),
      );
  else
    a.filter((p) => inside(p.created)).forEach((p) =>
      kind == "categories"
        ? p.cats.forEach((i) => add(by(cats, i)?.name || "Khác"))
        : add(
            kind == "authors"
              ? p.author
              : kind == "states"
                ? states[p.state]
                : date(p.created),
          ),
    );
  let data = arr(rows).sort(),
    max = Math.max(1, ...Object.values(rows));
  function csv() {
    let el = document.createElement("a");
    el.href = URL.createObjectURL(
      new Blob([
        "\ufeff" +
          [[kinds[kind], "Số lượng"], ...data]
            .map((row) =>
              row
                .map(
                  (v) =>
                    '"' +
                    String(v)
                      .replaceAll('"', '""')
                      .replace(/^[=+@-]/, "'$&") +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ]),
    );
    el.download = "Thong-ke.csv";
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 3000);
  }
  function list(a) {
    return a.length
      ? a.slice(0, 5).map((p) => (
          <a key={p.id} href={"#cms/review/" + p.id} className="story">
            <Pic p={p} />
            <div>
              <b>{p.title}</b>
              <br />
              <small>
                {p.author} · {num(p.views)} lượt xem
              </small>
            </div>
          </a>
        ))
      : empty;
  }
  return (
    <>
      <div className="grid">
        {arr(metrics).map(([k, v], i) => (
          <Panel key={k}>
            <small>{!d.users && i == 4 ? "Tác giả" : k}</small>
            <h2>{num(v)}</h2>
          </Panel>
        ))}
      </div>
      <div className="dual">
        <Panel title="Thống kê theo thời gian">
          <div className="row tabs">
            <Pick options={kinds} v={kind} set={K} />
            <Pick
              v={days}
              set={D}
              options={{
                1: "Hôm nay",
                7: "7 ngày qua",
                30: "30 ngày qua",
                month: "Tháng này",
                range: "Tùy chọn",
              }}
            />
            <button onClick={csv}>Xuất CSV</button>
          </div>
          {days == "range" && (
            <div className="row">
              <Input type="date" label="Từ" v={from} set={A} />
              <Input type="date" label="Đến" v={to} set={B} />
            </div>
          )}
          <div className="plot">
            {!data.length
              ? empty
              : data.map(([t, v]) => (
                  <div key={t}>
                    <div className="between">
                      <small>{t}</small>
                      <b>{num(v)}</b>
                    </div>
                    <div
                      className="bar"
                      style={{ width: (100 * v) / max + "%" }}
                    />
                  </div>
                ))}
          </div>
        </Panel>
        <Panel title="Đọc nhiều nhất">
          {list(a.filter((p) => p.online).sort((x, y) => y.views - x.views))}
        </Panel>
        <Panel title="Bài chờ kiểm duyệt">
          {list(a.filter((p) => p.state == "pending"))}
        </Panel>
        <Panel title="Bình luận chờ duyệt">
          {c
            .filter((x) => x.state == "pending")
            .slice(0, 6)
            .map((x) => (
              <a className="story" href="#cms/comments" key={x.id}>
                {x.name} · {x.text}
              </a>
            ))}
        </Panel>
        <Panel title="Mới cập nhật">{list(a)}</Panel>
        <Panel title="Hoạt động gần đây">
          {d.log.slice(0, 8).map((e) => (
            <p key={e.id}>
              <small>
                {dt(e.created)} · {e.actor__first_name}
              </small>
              <br />
              {e.action}
            </p>
          ))}
        </Panel>
      </div>
    </>
  );
}
function Tabs({ options, v, set }) {
  return (
    <div className="row tabs">
      {arr(options).map(([k, t]) => (
        <button
          key={k}
          className={v == k ? "primary" : ""}
          onClick={() => set(k)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
function Records({ comments = false }) {
  let { me, desk, mutate, cat, cats, refresh } = ctx(),
    [status, S] = state("all"),
    [q, Q] = state(""),
    [sel, L] = state([]),
    [who, W] = state(""),
    [c, C] = state(""),
    [from, A] = state(""),
    [to, B] = state(""),
    a = desk.items,
    source = comments ? desk.comments : a;
  let rows = source.filter(
    (x) =>
      (status == "all"
        ? x.state != "trash"
        : status == "mine"
          ? x.uid == me.id
          : status == "reported"
            ? x.reports > 0
            : x.state == status) &&
      (!c || x.cats?.includes(+c)) &&
      (!who || x.author == who) &&
      (!from || x.created.slice(0, 10) >= from) &&
      (!to || x.created.slice(0, 10) <= to) &&
      (comments ? x.text + " " + x.name : x.title)
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  function pick(x) {
    return (
      <input
        type="checkbox"
        checked={sel.includes(x.id)}
        onChange={() => L(toggle(sel, x.id))}
      />
    );
  }
  async function batch(list, s) {
    if (!list.length) return notify("Chọn ít nhất một dòng");
    let note = s == "rejected" ? prompt("Lý do từ chối") : "";
    if (
      (s == "rejected" && !note) ||
      (["trash", "delete"].includes(s) && !confirm("Xác nhận xóa?")) ||
      (s == "purge" &&
        !confirm(
          "Xóa vĩnh viễn " +
            list.length +
            " bài viết? Thao tác này không thể hoàn tác.",
        ))
    )
      return;
    try {
      for (let x of list)
        await api(
          comments
            ? s == "delete"
              ? "removeComment"
              : "moderate"
            : s == "purge"
              ? "purge"
              : "move",
          { id: x.id, state: s, version: x.version, note },
        );
      notify("Đã cập nhật");
    } finally {
      L([]);
      refresh();
    }
  }
  let actions = comments
    ? {
        approved: "Duyệt",
        hidden: "Ẩn",
        rejected: "Từ chối",
        spam: "Spam",
        delete: "Xóa",
      }
    : status == "trash"
      ? { draft: "Khôi phục", purge: "Xóa vĩnh viễn" }
      : { pending: "Gửi kiểm duyệt", trash: "Thùng rác" };
  return (
    <>
      <Tabs
        v={status}
        set={(s) => {
          S(s);
          L([]);
        }}
        options={
          comments
            ? {
                all: "Tất cả",
                pending: "Chờ kiểm duyệt",
                approved: "Đã duyệt",
                rejected: "Đã từ chối",
                hidden: "Đã ẩn",
                reported: "Bị báo cáo",
                spam: "Spam",
              }
            : {
                all: "Tất cả",
                mine: "Của tôi",
                ...Object.fromEntries(arr(states).slice(0, 9)),
              }
        }
      />
      <div className="row tabs">
        <Input label="Tìm kiếm" v={q} set={Q} />
        {!comments && (
          <>
            <Pick
              options={{
                "": "Mọi danh mục",
                ...Object.fromEntries(cats.map((x) => [x.id, x.name])),
              }}
              v={c}
              set={C}
            />
            <Pick
              options={{
                "": "Tác giả",
                ...Object.fromEntries(a.map((x) => [x.author, x.author])),
              }}
              v={who}
              set={W}
            />
          </>
        )}
        <Input label="Từ ngày" type="date" v={from} set={A} />
        <Input label="Đến ngày" type="date" v={to} set={B} />
      </div>
      <div className="row tabs">
        <button onClick={() => L(sel.length ? [] : rows.map((x) => x.id))}>
          {sel.length ? "Bỏ chọn" : "Chọn tất cả"} ({rows.length})
        </button>
        {!!sel.length &&
          arr(actions).map(([s, t]) => (
            <button
              key={s}
              onClick={() =>
                batch(
                  rows.filter((x) => sel.includes(x.id)),
                  s,
                )
              }
            >
              {t}
            </button>
          ))}
      </div>
      {comments ? (
        <Table
          cols=" |Độc giả|Bình luận / Bài viết|Trạng thái|Báo cáo|Người duyệt|Thao tác"
          rows={rows}
          render={(x) => [
            pick(x),
            <>
              {x.name}
              <br />
              {dt(x.created)}
            </>,
            <div className="titleCell">
              {x.text}
              <br />
              <small>
                <a href={"#cms/review/" + x.story}>{by(a, x.story)?.title}</a>
              </small>
            </div>,
            <Badge s={x.state} />,
            x.reports,
            x.by,
            <div className="titleCell">
              {arr(actions).map(([s, t]) => (
                <button key={s} className="flat" onClick={() => batch([x], s)}>
                  {t}
                </button>
              ))}
            </div>,
          ]}
        />
      ) : (
        <Table
          cols=" |Ảnh|Tiêu đề / Danh mục|Tác giả|Trạng thái|Xem|Bình luận|Ngày tạo|Cập nhật|Xuất bản|Thao tác"
          rows={rows}
          render={(p) => [
            pick(p),
            <Pic p={p} />,
            <div className="titleCell">
              <b>
                <a href={"#cms/review/" + p.id}>{p.title}</a>
              </b>
              <br />
              <small>{p.cats.map(cat).join(" · ")}</small>
              <p>
                <a className="badge" href={"#cms/review/" + p.id}>
                  Chi tiết
                </a>{" "}
                {(me.id == p.uid || me.role == "admin") && (
                  <a href={"#cms/write/" + p.id}>Sửa</a>
                )}
              </p>
            </div>,
            p.author,
            <Badge s={p.state} />,
            num(p.views),
            p.count,
            dt(p.created),
            dt(p.updated),
            dt(p.published),
            <a href={"#cms/review/" + p.id}>Mở →</a>,
          ]}
        />
      )}
    </>
  );
}
function Detail() {
  let { id, page, me, desk, mutate, refresh } = ctx(),
    [n, N] = state(""),
    [data, w, set] = useData("detail", { id }, id + n),
    [note, T] = state(""),
    [due, D] = state(""),
    [preview, P] = state(),
    [diff, V] = state();
  if (!data) return w;
  let p = data.post,
    own = p.uid == me.id || me.role == "admin",
    s = p.state,
    permit = me.role == "admin" || desk.selfReview || p.uid != me.id;
  if (page == "write") return <Writer initial={p} />;
  async function move(state) {
    if (state == "trash" && !confirm("Chuyển vào thùng rác?")) return;
    await mutate("move", {
      id,
      version: p.version,
      note,
      state,
      due: due ? new Date(due).toISOString() : null,
    });
    N(Date.now());
    T("");
  }
  function btn(k, t) {
    return (
      <button
        className={["approved", "published"].includes(k) ? "primary" : ""}
        onClick={() => move(k)}
      >
        {t}
      </button>
    );
  }
  return (
    <>
      <a href="#cms/posts">← Danh sách</a>
      <div className="edit">
        <Panel>
          <Article p={p} />
        </Panel>
        <div>
          <Panel title="Xử lý bài viết">
            <Badge s={s} />
            <p>
              {p.author} · {dt(p.updated)}
            </p>
            {p.online && <a href={"#read/" + id}>Xem bản đang đăng ↗</a>}
            <textarea
              value={note}
              placeholder="Ghi chú kiểm duyệt"
              onChange={(e) => T(e.target.value)}
            />
            <div className="row">
              {own && s != "trash" && (
                <a href={"#cms/write/" + id} className="badge">
                  Chỉnh sửa
                </a>
              )}
              <button onClick={() => P(p)}>Xem trước</button>
              <button
                onClick={async () => {
                  let x = await api("save", {
                    ...p,
                    id: null,
                    title: p.title + " (Bản sao)",
                  });
                  await refresh();
                  go("cms/write/" + x.id);
                }}
              >
                Nhân bản
              </button>
              {own &&
                ["draft", "revision", "rejected", "withdrawn"].includes(s) &&
                btn("pending", "Gửi kiểm duyệt")}
              {s == "pending" &&
                (permit ? (
                  <>
                    {btn("approved", "Phê duyệt")}
                    {btn("revision", "Yêu cầu chỉnh sửa")}
                    {btn("rejected", "Từ chối")}
                  </>
                ) : (
                  <small>Chờ người khác phê duyệt.</small>
                ))}
              {["approved", "scheduled"].includes(s) && (
                <>
                  {btn("published", "Xuất bản")}
                  <Input
                    type="datetime-local"
                    label={"Lịch đăng · " + dt(p.due)}
                    v={due}
                    set={D}
                  />
                  {btn("scheduled", "Hẹn giờ")}
                </>
              )}
              {me.role == "admin" && p.online && btn("withdrawn", "Thu hồi")}
              {own &&
                (s == "trash" ? (
                  <>
                    {btn("draft", "Khôi phục")}
                    <button
                      onClick={async () => {
                        if (
                          !confirm(
                            "Xóa vĩnh viễn bài viết này? Thao tác này không thể hoàn tác.",
                          )
                        )
                          return;
                        await mutate("purge", { id, version: p.version });
                        location.hash = "cms/posts";
                      }}
                    >
                      Xóa vĩnh viễn
                    </button>
                  </>
                ) : (
                  (me.role == "admin" ||
                    (!p.online &&
                      ["draft", "revision", "rejected"].includes(s))) &&
                  btn("trash", "Thùng rác")
                ))}
            </div>
          </Panel>
          <Panel title="Lịch sử xử lý">
            {data.history.map((e) => (
              <div key={e.id} className="comment">
                <small>
                  {dt(e.time)} · {e.actor}
                </small>
                <p>{e.action}</p>
                {e.after.body !== undefined && (
                  <button onClick={() => V(e)}>So sánh phiên bản</button>
                )}
              </div>
            ))}
          </Panel>
        </div>
      </div>
      {preview && (
        <Dialog wide title="Xem trước" close={() => P(null)}>
          <Article p={p} />
        </Dialog>
      )}
      {diff && (
        <Dialog wide title="Trước và sau" close={() => V(null)}>
          <div className="dual">
            {diff.before.cats ? <Article p={diff.before} /> : empty}
            <Article p={diff.after} />
          </div>
        </Dialog>
      )}
    </>
  );
}

async function upload(file, method = "upload") {
  let b = new FormData();
  b.append("file", file);
  return api(method, b);
}
function Writer({ initial }) {
  let { me, cats, refresh, desk } = ctx(),
    key = "draft:" + me.id + ":" + (initial?.id || 0),
    backup = JSON.parse(localStorage.getItem(key) || "null"),
    [x, X] = state(() =>
      backup && backup.version === initial?.version
        ? backup
        : initial || {
            title: "",
            intro: "",
            body: "",
            comments: true,
            author: me.name,
            cats: [],
          },
    ),
    [q, Q] = state(""),
    [popup, P] = state(),
    [saving, S] = state(""),
    [full, F] = state(false),
    [busy, B] = state(false),
    flag = ref(false);
  let update = (k, v) => X((y) => ({ ...y, [k]: v }));
  async function insert(files) {
    for (let f of files) {
      let m = await upload(f);
      editor.chain().focus().setImage({ src: m.url, alt: m.name }).run();
    }
    refresh();
  }
  let editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Image,
      TableKit,
      TextStyleKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
    ],
    content: vietnameseHtml(x.body),
    onUpdate: ({ editor }) => update("body", editor.getHTML()),
    editorProps: {
      transformPastedHTML: vietnameseHtml,
      transformPastedText: (text) => text.normalize("NFC"),
      handleDrop: (_, e) => {
        if (e.dataTransfer.files.length) {
          insert(e.dataTransfer.files);
          return true;
        }
        return false;
      },
      handlePaste: (_, e) => {
        if (e.clipboardData.files.length) {
          insert(e.clipboardData.files);
          return true;
        }
        return false;
      },
    },
  });
  effect(() => {
    if (flag.current) return;
    try {
      localStorage.setItem(key, JSON.stringify(x));
      S("Đã tự lưu trên máy");
    } catch {
      S("Không đủ bộ nhớ trình duyệt");
    }
  }, [x]);
  async function save(submit) {
    B(true);
    try {
      let z = await api("save", { ...x, submit });
      flag.current = true;
      localStorage.removeItem(key);
      await refresh();
      notify(submit ? "Đã gửi kiểm duyệt" : "Đã lưu nháp");
      go("cms/review/" + z.id);
    } finally {
      B(false);
    }
  }
  if (!editor) return null;
  let chain = () => editor.chain().focus(),
    tools = {
      "↶": "undo",
      "↷": "redo",
      B: "toggleBold",
      I: "toggleItalic",
      U: "toggleUnderline",
      S: "toggleStrike",
      "1.": "toggleOrderedList",
      "•": "toggleBulletList",
      "❝": "toggleBlockquote",
      "―": "setHorizontalRule",
      Bảng: "insertTable",
      "+ Hàng": "addRowAfter",
      "+ Cột": "addColumnAfter",
      "Xóa bảng": "deleteTable",
    };
  function tree(parent = null) {
    return cats
      .filter((c) => c.enabled && c.parent == parent)
      .map((c) => (
        <div key={c.id}>
          {c.name.toLowerCase().includes(q.toLowerCase()) && (
            <Tick
              t={c.name}
              v={x.cats.includes(c.id)}
              set={() => update("cats", toggle(x.cats, c.id))}
            />
          )}{" "}
          {cats.some((y) => y.parent == c.id) && (
            <details open>
              <summary>Danh mục con</summary>
              <div style={{ paddingLeft: 16 }}>{tree(c.id)}</div>
            </details>
          )}
        </div>
      ));
  }
  return (
    <>
      <div className="row tabs">
        <a href="#cms/posts">← Danh sách</a>
        <Badge s={x.state || "draft"} />
        <small>{saving}</small>
        <button disabled={busy} onClick={() => save(false)}>
          Lưu bản nháp
        </button>
        <button onClick={() => P("preview")}>Xem trước</button>
        <button disabled={busy} className="primary" onClick={() => save(true)}>
          Gửi kiểm duyệt
        </button>
      </div>
      <div className="edit">
        <Panel>
          <Input
            label="Tiêu đề bài viết"
            id="titleIn"
            v={x.title}
            set={(v) => update("title", v)}
          />
          <Input label="Tiêu đề phụ" v={x.sub} set={(v) => update("sub", v)} />
          <label>
            Mô tả ngắn
            <textarea
              value={x.intro || ""}
              onChange={(e) => update("intro", e.target.value)}
            />
          </label>
          <div className={full ? "full" : ""}>
            <div
              className="tools"
              onMouseDown={(e) => {
                if (e.target.tagName == "BUTTON") e.preventDefault();
              }}
            >
              <select
                onChange={(e) =>
                  +e.target.value
                    ? chain().toggleHeading({ level: +e.target.value }).run()
                    : chain().setParagraph().run()
                }
              >
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <option key={i} value={i}>
                    {i ? "H" + i : "Đoạn văn"}
                  </option>
                ))}
              </select>
              <select
                onChange={(e) => chain().setFontFamily(e.target.value).run()}
              >
                {["Be Vietnam Pro", "Inter"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                defaultValue="18"
                onChange={(e) =>
                  chain()
                    .setFontSize(e.target.value + "px")
                    .run()
                }
              >
                {[12, 14, 16, 18, 20, 24, 28, 32, 40].map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
              {arr(tools).map(([t, k]) => (
                <button key={k} title={k} onClick={() => chain()[k]().run()}>
                  {t}
                </button>
              ))}
              <input
                type="color"
                title="Màu chữ"
                onChange={(e) => chain().setColor(e.target.value).run()}
              />
              <input
                type="color"
                title="Tô nền"
                defaultValue="#f9dd64"
                onChange={(e) =>
                  chain().setHighlight({ color: e.target.value }).run()
                }
              />
              {["left", "center", "right", "justify"].map((s, i) => (
                <button key={s} onClick={() => chain().setTextAlign(s).run()}>
                  {["Trái", "Giữa", "Phải", "Đều"][i]}
                </button>
              ))}
              <button
                onClick={() => {
                  let href = prompt("Địa chỉ liên kết HTTPS");
                  if (href?.startsWith("https://"))
                    chain().setLink({ href }).run();
                }}
              >
                Liên kết
              </button>
              <button onClick={() => P("body")}>Chèn ảnh</button>
              <button
                onClick={() => {
                  if (!editor.isActive("image"))
                    return notify("Chọn ảnh trong bài");
                  let alt = prompt("Mô tả ảnh"),
                    width = +prompt("Chiều rộng px", "600");
                  chain().updateAttributes("image", { alt, width }).run();
                }}
              >
                Cỡ ảnh / Alt
              </button>
              <button
                onClick={() =>
                  chain()
                    .insertContent(prompt("Ký tự")?.charAt(0) || "")
                    .run()
                }
              >
                Ω
              </button>
              <button onClick={() => chain().sinkListItem("listItem").run()}>
                →
              </button>
              <button onClick={() => chain().liftListItem("listItem").run()}>
                ←
              </button>
              <select
                title="Giãn dòng"
                onChange={(e) => chain().setLineHeight(e.target.value).run()}
              >
                <option value="1.5">1.5</option>
                <option value="1">1</option>
                <option value="2">2</option>
              </select>
              <button
                onClick={() => chain().unsetAllMarks().clearNodes().run()}
              >
                Xóa kiểu
              </button>
              <button onClick={() => F(!full)}>⛶</button>
              <label className="action">
                ↑ Nhập DOCX
                <input
                  hidden
                  type="file"
                  accept=".docx"
                  onChange={async (e) => {
                    let f = e.target.files[0];
                    if (f) {
                      notify("Đang nhập Word…");
                      let z = await upload(f, "docx");
                      chain().insertContent(z.body).run();
                      refresh();
                      notify("Đã nhập Word");
                    }
                  }}
                />
              </label>
            </div>
            <EditorContent editor={editor} />
            <small>
              {editor.getText().split(/\s+/).filter(Boolean).length} từ ·{" "}
              {editor.getText().length} ký tự
            </small>
          </div>
        </Panel>
        <div>
          <Panel title="Danh mục">
            <input
              placeholder="Tìm danh mục…"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            <div className="tree">{tree()}</div>
            <label>
              Danh mục chính
              <Pick
                v={x.cats[0]}
                options={Object.fromEntries(
                  x.cats.map((i) => [i, by(cats, i)?.name]),
                )}
                set={(v) =>
                  update("cats", [+v, ...x.cats.filter((i) => i != v)])
                }
              />
            </label>
            <Fields
              obj={x}
              set={X}
              labels={{ tags: "Thẻ, cách nhau bằng dấu phẩy" }}
            />
          </Panel>
          <Panel title="Ảnh đại diện">
            {x.image && <img className="cover" src={x.image} />}
            <button onClick={() => P("image")}>Chọn hoặc tải ảnh</button>
            <Fields
              obj={x}
              set={X}
              labels={{
                caption: "Chú thích và nguồn ảnh",
                video: "URL video HTTPS",
              }}
            />
          </Panel>
          <Panel title="Thiết lập">
            {x.author}
            {arr({
              comments: "Cho phép bình luận",
              star: "Tin nổi bật",
              hot: "Tin nóng",
            }).map(([k, t]) => (
              <Tick key={k} t={t} v={x[k]} set={(v) => update(k, v)} />
            ))}
          </Panel>
          <Panel title="SEO">
            <Fields
              obj={x}
              set={X}
              labels={{
                slug: "Slug",
                metaTitle: "Tiêu đề SEO",
                description: "Mô tả SEO",
                keywords: "Từ khóa",
                canonical: "URL chuẩn",
              }}
            />
            <button onClick={() => P("seo")}>Xem kết quả</button>
          </Panel>
        </div>
      </div>
      {popup && (
        <Dialog
          wide
          title={
            popup == "preview"
              ? "Xem trước"
              : popup == "seo"
                ? "Tìm kiếm"
                : "Thư viện ảnh"
          }
          close={() => P(null)}
        >
          {popup == "preview" ? (
            <Article p={{ ...x, body: editor.getHTML() }} />
          ) : popup == "seo" ? (
            <>
              <h3>{x.metaTitle || x.title}</h3>
              {x.description || x.intro}
            </>
          ) : (
            <Media
              choose={(m) => {
                P(null);
                if (popup == "image") update("image", m.url);
                else
                  chain()
                    .setImage({
                      src: m.url,
                      alt: m.meta.alt || m.name,
                      title: m.meta.caption || "",
                    })
                    .run();
              }}
            />
          )}
        </Dialog>
      )}
    </>
  );
}
function Media({ choose }) {
  let { desk, refresh, mutate } = ctx(),
    [q, Q] = state(""),
    [grid, G] = state(true),
    [m, M] = state(),
    [progress, S] = state(""),
    [folder, D] = state(""),
    [who, W] = state(""),
    [from, A] = state("");
  async function load(files) {
    try {
      for (let i = 0; i < files.length; i++) {
        S("Đang tải " + (i + 1) + " / " + files.length);
        await upload(files[i]);
      }
    } finally {
      S("");
      refresh();
    }
  }
  let items = desk.media.filter(
    (x) =>
      x.name.toLowerCase().includes(q.toLowerCase()) &&
      (!folder || x.meta.folder == folder) &&
      (!who || x.owner == who) &&
      (!from || x.created.slice(0, 10) >= from),
  );
  return (
    <>
      <div
        className="panel"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          load(e.dataTransfer.files);
        }}
      >
        <h3>
          <Upload /> Kéo thả hoặc chọn ảnh
        </h3>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => load(e.target.files)}
        />
        {progress}
      </div>
      <div className="row tabs">
        <Input label="Tên ảnh" v={q} set={Q} />
        <Pick
          v={folder}
          set={D}
          options={{
            "": "Thư mục",
            ...Object.fromEntries(
              desk.media
                .filter((x) => x.meta.folder)
                .map((x) => [x.meta.folder, x.meta.folder]),
            ),
          }}
        />
        <Pick
          v={who}
          set={W}
          options={{
            "": "Người tải",
            ...Object.fromEntries(desk.media.map((x) => [x.owner, x.owner])),
          }}
        />
        <Input label="Từ ngày" v={from} set={A} type="date" />
        <button onClick={() => G(!grid)}>
          {grid ? "Danh sách" : "Dạng lưới"}
        </button>
      </div>
      <div className={grid ? "grid" : "list"}>
        {items.map((x) => (
          <button
            key={x.id}
            className="asset"
            onClick={() => (choose ? choose(x) : M(x))}
          >
            <img loading="lazy" className="cover" src={x.url} />
            {x.name}
          </button>
        ))}
      </div>
      {!items.length && empty}
      {m && (
        <Dialog title="Chi tiết ảnh" close={() => M(null)}>
          <img className="cover" src={m.url} />
          <small>
            {m.meta.width &&
              m.meta.width +
                " × " +
                m.meta.height +
                " · " +
                num(m.meta.size) +
                " byte"}{" "}
            · {m.owner}
          </small>
          <Fields obj={m} set={M} labels={{ name: "Tên ảnh" }} />
          <Fields
            obj={m.meta}
            set={(meta) => M({ ...m, meta })}
            labels={{
              folder: "Thư mục",
              alt: "Văn bản thay thế",
              caption: "Chú thích",
              source: "Nguồn ảnh",
            }}
          />
          <button onClick={() => copy(new URL(m.url, location.href).href)}>
            Sao chép URL
          </button>
          <button
            className="primary"
            onClick={async () => {
              await mutate("media", m);
              M(null);
            }}
          >
            Lưu
          </button>
          <button
            onClick={async () => {
              if (confirm("Xóa ảnh?")) {
                await mutate("media", { id: m.id, delete: true });
                M(null);
              }
            }}
          >
            Xóa
          </button>
        </Dialog>
      )}
    </>
  );
}
function Categories() {
  let { cats, desk, mutate } = ctx(),
    [x, X] = state(),
    [q, Q] = state("");
  function branch(parent = null, depth = 0) {
    return cats
      .filter((c) => c.parent == parent)
      .flatMap((c) => [{ ...c, depth }, ...branch(c.id, depth + 1)]);
  }
  return (
    <>
      <div className="between tabs">
        <Input label="Tìm danh mục" v={q} set={Q} />
        <button
          className="primary"
          onClick={() =>
            X({
              name: "",
              parent: null,
              enabled: true,
              meta: {},
              order: cats.length,
            })
          }
        >
          ＋ Thêm danh mục
        </button>
      </div>
      <Table
        cols="Danh mục|Mã|Thứ tự|Bài viết|Hiển thị|Thao tác"
        rows={branch().filter((c) =>
          c.name.toLowerCase().includes(q.toLowerCase()),
        )}
        render={(c) => [
          <b style={{ paddingLeft: 20 * c.depth }}>
            {c.depth ? "↳ " : ""}
            {c.name}
          </b>,
          c.meta.code || "DM" + c.id,
          c.order,
          desk.items.filter((p) => p.cats.includes(c.id)).length,
          <button
            onClick={() => mutate("category", { ...c, enabled: !c.enabled })}
          >
            {c.enabled ? "Bật" : "Tắt"}
          </button>,
          <>
            <button onClick={() => X(c)}>Sửa</button>
            <button
              onClick={() =>
                confirm("Xóa danh mục?") &&
                mutate("category", { id: c.id, delete: true })
              }
            >
              Xóa
            </button>
          </>,
        ]}
      />
      {x && (
        <Dialog title="Danh mục" close={() => X(null)}>
          <Fields
            obj={x}
            set={X}
            labels={{ name: "Tên danh mục", order: "Thứ tự" }}
          />
          <Pick
            v={x.parent}
            set={(v) => X({ ...x, parent: +v || null })}
            options={{
              "": "Cấp gốc",
              ...Object.fromEntries(
                cats.filter((c) => c.id != x.id).map((c) => [c.id, c.name]),
              ),
            }}
          />
          <Fields
            obj={x.meta}
            set={(meta) => X({ ...x, meta })}
            labels={{
              code: "Mã",
              slug: "Slug",
              desc: "Mô tả",
              icon: "Biểu tượng",
              seo: "SEO",
            }}
          />
          <Tick
            t="Hoạt động"
            v={x.enabled}
            set={(enabled) => X({ ...x, enabled })}
          />
          <button
            className="primary"
            onClick={async () => {
              await mutate("category", x);
              X(null);
            }}
          >
            Lưu danh mục
          </button>
        </Dialog>
      )}
    </>
  );
}
function moveItem(a, i, j) {
  let b = [...a];
  if (j >= 0 && j < b.length) b.splice(j, 0, b.splice(i, 1)[0]);
  return b;
}
function Menus() {
  let { desk, cats, mutate } = ctx(),
    [all, A] = state(desk.draftMenus),
    [key, K] = state("header"),
    [id, I] = state(),
    [url, U] = state(""),
    [preview, P] = state(false),
    drag = ref(),
    a = all[key] || [],
    m = by(a, id),
    set = (b) => A({ ...all, [key]: b }),
    change = (x) => set(a.map((y) => (y.id == x.id ? x : y))),
    opts = {
      "": "URL tùy chỉnh",
      "#home": "Trang chủ",
      "#info": "Giới thiệu",
      "#rules": "Quy định bình luận",
      ...Object.fromEntries(cats.map((x) => ["#cat/" + x.id, x.name])),
      ...Object.fromEntries(
        desk.items
          .filter((p) => p.online)
          .map((x) => ["#read/" + x.id, x.title]),
      ),
    };
  function add() {
    let id = Date.now();
    set([...a, { id, name: opts[url], url: url || "https://", parent: null }]);
    I(id);
  }
  function tree(p = null) {
    return a
      .filter((x) => x.parent == p)
      .map((x) => {
        let i = a.indexOf(x);
        return (
          <div key={x.id}>
            <div
              draggable
              onDragStart={() => (drag.current = i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => set(moveItem(a, drag.current, i))}
              className="story between"
            >
              <button
                className={id == x.id ? "primary" : "flat"}
                onClick={() => I(x.id)}
              >
                ⠿ {x.name}
              </button>
              <span>
                <button onClick={() => set(moveItem(a, i, i - 1))}>↑</button>
                <button onClick={() => set(moveItem(a, i, i + 1))}>↓</button>
              </span>
            </div>
            <div style={{ paddingLeft: 15 }}>{tree(x.id)}</div>
          </div>
        );
      });
  }
  return (
    <>
      <Tabs
        options={{
          header: "Đầu trang",
          footer: "Chân trang",
          mobile: "Di động",
          extra: "Menu phụ",
        }}
        v={key}
        set={(v) => {
          K(v);
          I(null);
        }}
      />
      <div className="row tabs">
        <button onClick={() => P(true)}>Xem trước</button>
        <button
          onClick={() => mutate("option", { key: "draftMenus", value: all })}
        >
          Lưu nháp
        </button>
        <button
          className="primary"
          onClick={() => mutate("option", { key: "menus", value: all })}
        >
          Xuất bản menu
        </button>
      </div>
      <div className="builder">
        <Panel title="Thêm liên kết">
          <Pick v={url} set={U} options={opts} />
          <p>
            <button onClick={add}>＋ Thêm vào menu</button>
          </p>
        </Panel>
        <Panel title="Cấu trúc menu">{tree()}</Panel>
        <Panel title="Thuộc tính">
          {m ? (
            <>
              <Fields
                obj={m}
                set={change}
                labels={{ name: "Tên hiển thị", url: "Liên kết" }}
              />
              <label>
                Menu cha
                <Pick
                  v={m.parent}
                  set={(v) => {
                    let t = by(a, v);
                    while (t) {
                      if (t.id == m.id) return notify("Không thể tạo vòng lặp");
                      t = by(a, t.parent);
                    }
                    change({ ...m, parent: +v || null });
                  }}
                  options={{
                    "": "Cấp gốc",
                    ...Object.fromEntries(
                      a.filter((y) => y.id != m.id).map((y) => [y.id, y.name]),
                    ),
                  }}
                />
              </label>
              <Tick
                t="Ẩn mục"
                v={m.hide}
                set={(hide) => change({ ...m, hide })}
              />
              <Tick
                t="Mở tab mới"
                v={m.blank}
                set={(blank) => change({ ...m, blank })}
              />
              <button
                onClick={() =>
                  set(
                    a
                      .filter((x) => x.id != id)
                      .map((x) =>
                        x.parent == id ? { ...x, parent: null } : x,
                      ),
                  )
                }
              >
                Xóa mục
              </button>
            </>
          ) : (
            "Chọn một mục để sửa"
          )}
        </Panel>
      </div>
      {preview && (
        <Dialog title="Menu" close={() => P(false)}>
          <div className="drawer">
            <Links items={a} />
          </div>
        </Dialog>
      )}
    </>
  );
}

function UsersPage() {
  let { desk, cats, mutate } = ctx(),
    [q, Q] = state(""),
    [x, X] = state(),
    [r, R] = state("");
  return (
    <>
      <div className="row tabs">
        <Input label="Tên hoặc email" v={q} set={Q} />
        <Pick options={{ "": "Mọi vai trò", ...roles }} v={r} set={R} />
        <button
          className="primary"
          onClick={() => X({ role: "reader", active: true, scope: [] })}
        >
          ＋ Thêm tài khoản
        </button>
      </div>
      <Table
        cols="Họ tên|Email|Vai trò|Ngày tạo|Đăng nhập|Bài / Bình luận|Trạng thái|Thao tác"
        rows={desk.users.filter(
          (x) =>
            (!r || x.role == r) &&
            (x.name + " " + x.email).toLowerCase().includes(q.toLowerCase()),
        )}
        render={(u) => [
          u.name,
          u.email,
          roles[u.role],
          dt(u.created),
          dt(u.last),
          desk.items.filter((p) => p.uid == u.id).length +
            " / " +
            desk.comments.filter((c) => c.uid == u.id).length,
          u.active ? "Hoạt động" : "Đã khóa",
          <>
            <button onClick={() => X(u)}>Sửa</button>
            <button onClick={() => mutate("user", { ...u, active: !u.active })}>
              {u.active ? "Khóa" : "Mở"}
            </button>
          </>,
        ]}
      />
      {x && (
        <Dialog title="Tài khoản" close={() => X(null)}>
          <Fields
            obj={x}
            set={X}
            labels={{ name: "Tên hiển thị", email: "Email" }}
          />
          <Input
            type="password"
            label={x.id ? "Mật khẩu mới (bỏ trống để giữ nguyên)" : "Mật khẩu"}
            v={x.password}
            set={(password) => X({ ...x, password })}
          />
          <Pick v={x.role} set={(role) => X({ ...x, role })} options={roles} />
          {x.role == "editor" && (
            <details>
              <summary>Phân công chuyên mục · mặc định tất cả</summary>
              {cats.map((c) => (
                <Tick
                  key={c.id}
                  t={c.name}
                  v={x.scope.includes(c.id)}
                  set={() => X({ ...x, scope: toggle(x.scope, c.id) })}
                />
              ))}
            </details>
          )}
          <button
            className="primary"
            onClick={async () => {
              await mutate("user", x);
              X(null);
            }}
          >
            Lưu tài khoản
          </button>
        </Dialog>
      )}
    </>
  );
}
function Rights() {
  let { desk, mutate } = ctx(),
    [x, X] = state(desk.rights);
  return (
    <>
      <p>
        Quyền kiểm duyệt áp dụng cho chuyên mục được phân công trong Người dùng.
      </p>
      <Table
        cols="Chức năng|Độc giả|Kiểm duyệt|Quản trị viên"
        rows={arr({
          write: "Soạn và sửa bài cá nhân",
          review: "Duyệt bài",
          publish: "Xuất bản",
          moderate: "Duyệt bình luận",
          media: "Tải và sửa ảnh",
        })}
        render={([k, t]) => [
          t,
          "—",
          <input
            type="checkbox"
            checked={x[k] !== false}
            onChange={(e) => X({ ...x, [k]: e.target.checked })}
          />,
          <Check />,
        ]}
      />
      <button
        className="primary"
        onClick={() => mutate("option", { key: "rights", value: x })}
      >
        Lưu phân quyền
      </button>
    </>
  );
}
function Config() {
  let { desk, mutate } = ctx(),
    [x, X] = state(desk.config),
    a = x.layout || Object.keys(blocks).map((k) => ({ k })),
    set = (layout) => X({ ...x, layout });
  return (
    <>
      <div className="dual">
        <Panel title="Thông tin website">
          <Fields
            obj={x}
            set={X}
            labels={{
              name: "Tên website",
              logo: "URL logo",
              color: "Màu nền điều hướng (#092750)",
              about: "Giới thiệu",
              contact: "Liên hệ",
              social: "Mạng xã hội",
              seo: "Mô tả SEO",
              banner: "Banner thông báo",
              max: "Dung lượng ảnh (MB)",
              banned: "Từ khóa cần duyệt, cách nhau bằng dấu phẩy",
            }}
          />
        </Panel>
        <div>
          <Panel title="Bố cục trang chủ">
            {a.map((m, i) => (
              <div className="between" key={m.k}>
                <Tick
                  t={blocks[m.k]}
                  v={!m.hide}
                  set={(v) =>
                    set(a.map((y) => (y == m ? { ...m, hide: !v } : y)))
                  }
                />
                <div>
                  <button onClick={() => set(moveItem(a, i, i - 1))}>↑</button>
                  <button onClick={() => set(moveItem(a, i, i + 1))}>↓</button>
                </div>
              </div>
            ))}
          </Panel>
          <Panel title="Kiểm duyệt">
            {arr({
              selfReview: "Cho phép người kiểm duyệt tự phê duyệt",
              registration: "Cho phép đăng ký",
              instant: "Tự duyệt bình luận trừ từ khóa đã chặn",
            }).map(([k, t]) => (
              <Tick key={k} t={t} v={x[k]} set={(v) => X({ ...x, [k]: v })} />
            ))}
          </Panel>
        </div>
      </div>
      <button
        className="primary"
        onClick={() => mutate("option", { key: "site", value: x })}
      >
        Lưu cấu hình
      </button>
    </>
  );
}
function Logs() {
  let { desk } = ctx(),
    [q, Q] = state(""),
    [x, X] = state();
  return (
    <>
      <Input label="Tìm theo người hoặc thao tác" v={q} set={Q} />
      <Table
        cols="Thời gian|Người thực hiện|Hành động|Đối tượng|Chi tiết"
        rows={desk.log.filter((e) =>
          (e.action + " " + e.actor__first_name)
            .toLowerCase()
            .includes(q.toLowerCase()),
        )}
        render={(e) => [
          dt(e.created),
          e.actor__first_name || "Hệ thống",
          e.action,
          e.story_id || "—",
          <button onClick={async () => X(await api("event", { id: e.id }))}>
            Trước / Sau
          </button>,
        ]}
      />
      {x && (
        <Dialog wide title={x.action} close={() => X(null)}>
          <div className="dual">
            {[x.before, x.after].map((t, i) => (
              <pre key={i}>{JSON.stringify(t, null, 2)}</pre>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
function Desk() {
  let { me, page, id, desk, toggleSide } = ctx();
  if (!me) return <a href="#login">Đăng nhập</a>;
  if (!desk) return <p>Đang tải…</p>;
  let View = {
    dashboard: Stats,
    posts: Records,
    comments: Records,
    categories: Categories,
    menus: Menus,
    media: Media,
    users: UsersPage,
    rights: Rights,
    reports: Stats,
    logs: Logs,
    settings: Config,
    write: id ? Detail : Writer,
    review: Detail,
  }[page];
  return (
    <>
      <Side />
      <div className="cms">
        <header>
          <div className="row">
            <button className="flat" onClick={toggleSide}>
              <Menu />
            </button>
            <span className="desktop">
              Quản trị / {nav[page] || "Bài viết"}
            </span>
          </div>
          <div className="row">
            <a href="#home">
              <ArrowUpRight /> Trang tin
            </a>
            <a href="#profile">
              <Bell />
            </a>
            <Tools />
          </div>
        </header>
        <div className="between">
          <h1>{nav[page] || (page == "write" ? "Soạn bài" : "Kiểm duyệt")}</h1>
          {["dashboard", "posts"].includes(page) && (
            <a className="action primary" href="#cms/write">
              <PenLine /> Viết bài
            </a>
          )}
        </div>
        {View &&
        (me.role == "admin" ||
          ![
            "categories",
            "menus",
            "users",
            "rights",
            "settings",
            "logs",
          ].includes(page)) ? (
          <View comments={page == "comments"} />
        ) : (
          empty
        )}
      </div>
    </>
  );
}
function Public() {
  let { page, me, site } = ctx(),
    View = {
      home: Feed,
      cat: Browse,
      latest: Browse,
      search: Browse,
      read: Read,
      login: Auth,
      register: Auth,
      forgot: Auth,
      reset: Auth,
      verify: Auth,
      profile: me ? Account : null,
    }[page];
  return (
    <>
      <Header />
      <main>
        {View ? (
          <View />
        ) : page == "profile" ? (
          <a href="#login">Đăng nhập</a>
        ) : (
          <Panel title={site.name}>
            {{
              info: site.about || "Tòa soạn " + site.name,
              terms: "Đăng tải nội dung bạn có quyền chia sẻ.",
              privacy:
                "Thông tin tài khoản được dùng để đăng nhập và quản lý tương tác.",
              rules:
                "Tôn trọng người đọc. Bình luận có thể được kiểm duyệt trước khi hiển thị.",
            }[page] || "Không tìm thấy trang"}
          </Panel>
        )}
      </main>
      <Footer />
    </>
  );
}
function Metadata({ page, id, posts, site }) {
  effect(() => {
    const article = page === "read" && by(posts, id);
    document.title = article
      ? (article.metaTitle || article.title) + " · " + site.name
      : site.name || "Nhịp Việt";
    for (const [k, v] of Object.entries({
      description: article?.description || article?.intro || site.seo || "",
      "og:title": document.title,
      "og:image": article?.image
        ? new URL(article.image, location.href).href
        : "",
      keywords: article?.keywords || "",
    })) {
      let tag = document.querySelector('meta[data-nv="' + k + '"]');
      if (!tag) {
        tag = document.createElement("meta");
        tag.dataset.nv = k;
        tag.setAttribute(k.startsWith("og:") ? "property" : "name", k);
        document.head.append(tag);
      }
      tag.content = v;
    }
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.append(link);
    }
    link.href = article?.canonical?.startsWith("https://")
      ? article.canonical
      : location.href;
  }, [page, id, posts, site]);
  return null;
}
function App() {
  let [hash, H] = state(location.hash),
    [data, A] = state(),
    [desk, D] = state(),
    [theme, T] = state(+(localStorage.theme || 0)),
    [compact, K] = state(false),
    [msg, M] = state(""),
    timer = ref(),
    seq = ref(0),
    parts = hash.slice(1).split("/"),
    cms = parts[0] == "cms",
    page = parts[+cms] || (cms ? "dashboard" : "home"),
    id = parts[1 + +cms];
  notify = (t) => {
    clearTimeout(timer.current);
    M(t);
    timer.current = setTimeout(() => M(""), 4500);
  };
  async function refresh() {
    let i = ++seq.current,
      a = await api("home"),
      d = cms && a.me && a.me.role != "reader" ? await api("desk") : null;
    if (i != seq.current) return;
    if (a.me?.id !== data?.me?.id) D(null);
    A(a);
    D(d);
    document.title = a.site.name || "Nhịp Việt";
    document.body.style.setProperty(
      "--nav",
      /^#[0-9a-f]{6}$/i.test(a.site.color) ? a.site.color : "#092750",
    );
  }
  async function mutate(action, b) {
    let r = await api(action, b);
    await refresh();
    notify("Đã cập nhật");
    return r;
  }
  effect(() => {
    function change() {
      H(location.hash);
      K(false);
      scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  effect(() => {
    refresh().catch((e) => notify(e.message));
  }, [hash]);
  effect(() => {
    let media = matchMedia("(prefers-color-scheme: dark)"),
      apply = () =>
        document.body.classList.toggle(
          "dark",
          theme == 2 || (!theme && media.matches),
        );
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  let value = {
    ...data,
    parts,
    cms,
    page,
    id,
    theme,
    setTheme: T,
    desk,
    refresh,
    mutate,
    compact,
    toggleSide: () => K(!compact),
    cat: (i) => by(data.cats, i)?.name || "",
  };
  let dialog = document.querySelector("dialog[open]");
  return (
    <C.Provider value={value}>
      {data && <Metadata {...value} />}
      <div className={compact ? "compact" : ""} key={hash}>
        {!data ? (
          <div className="load">Đang tải…</div>
        ) : cms && data.me && data.me.role != "reader" ? (
          <Desk />
        ) : (
          <Public />
        )}
      </div>
      {msg &&
        createPortal(
          <output role="status">{msg}</output>,
          dialog || document.body,
        )}
    </C.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
