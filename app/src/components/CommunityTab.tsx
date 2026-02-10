import { useEffect, useState } from "react";

interface CommunityPost {
  id: string;
  author: string;
  message: string;
  createdAt: string;
}

const STORAGE_KEY = "launchpad_community_posts_v1";

function loadPosts(): CommunityPost[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CommunityPost[];
    return parsed ?? [];
  } catch {
    return [];
  }
}

function savePosts(posts: CommunityPost[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts.slice(0, 100)));
}

export function CommunityTab() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [author, setAuthor] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setPosts(loadPosts());
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;

    const name = author.trim() || "匿名用户";
    const post: CommunityPost = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      author: name,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };

    const next = [post, ...posts];
    setPosts(next);
    savePosts(next);
    setMessage("");
  }

  return (
    <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-4xl w-full mx-auto p-6 md:p-8 space-y-6">
      <div className="space-y-1">
        <div className="text-lg font-semibold text-slate-100">社区讨论（本地试验版）</div>
        <div className="text-xs text-slate-400">
          为隐私与简单性考虑，本页面的留言仅存储在当前浏览器的 LocalStorage 中，不会上链、不上传服务器。
          真正生产环境建议使用 GitHub Discussions、Discourse 或去中心化论坛方案。
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="space-y-1 md:col-span-1">
            <label className="text-slate-300">昵称（可选）</label>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="例如：Alice"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>
          <div className="space-y-1 md:col-span-3">
            <label className="text-slate-300">留言内容</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={2}
              placeholder="分享你的使用体验、问题或建议（仅当前浏览器可见）"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all resize-y"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!message.trim()}
            className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-sky-500 via-emerald-500 to-violet-500 text-white font-semibold text-xs px-4 py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            发表留言
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">最近留言</h3>
          <div className="text-[10px] text-slate-500">
            {posts.length === 0 ? "暂无留言" : `共 ${posts.length} 条（仅本地）`}
          </div>
        </div>

        {posts.length > 0 && (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {posts.map((post) => (
              <div
                key={post.id}
                className="rounded-xl border border-slate-800/80 bg-black/40 px-4 py-3 text-xs text-slate-200"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-sky-300">{post.author}</span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(post.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="whitespace-pre-wrap break-words text-slate-200">{post.message}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2 text-[11px] text-slate-300">
        <div className="font-semibold">官方社区入口建议</div>
        <div>• 使用 GitHub Issues / Discussions 进行问题反馈与功能讨论；</div>
        <div>• 为项目部署 Discourse / Guild / Mirror 等社区平台；</div>
        <div>• 或集成去中心化社交协议（如 Lens / Farcaster）实现真正链上社区。</div>
      </section>
    </div>
  );
}

