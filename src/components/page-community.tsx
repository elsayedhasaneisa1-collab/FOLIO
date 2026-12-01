"use client";

import { useState, useTransition } from "react";
import { addPageComment, togglePageFollow, togglePageLike } from "@/lib/actions/community";

export default function PageCommunity({
  pageId,
  signedIn,
  liked,
  following,
  likeCount,
  followerCount,
  comments,
}: {
  pageId: string;
  signedIn: boolean;
  liked: boolean;
  following: boolean;
  likeCount: number;
  followerCount: number;
  comments: { id: string; body: string; createdAt: Date; name: string; username: string }[];
}) {
  const [isLiked, setIsLiked] = useState(liked);
  const [isFollowing, setIsFollowing] = useState(following);
  const [likes, setLikes] = useState(likeCount);
  const [followers, setFollowers] = useState(followerCount);
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function like() {
    startTransition(async () => {
      const result = await togglePageLike(pageId);
      if (result.ok && "liked" in result) {
        setIsLiked(result.liked);
        setLikes((n) => n + (result.liked ? 1 : -1));
      } else if (result.error) setNotice(result.error);
    });
  }

  function follow() {
    startTransition(async () => {
      const result = await togglePageFollow(pageId);
      if (result.ok && "following" in result) {
        setIsFollowing(result.following);
        setFollowers((n) => n + (result.following ? 1 : -1));
      } else if (result.error) setNotice(result.error);
    });
  }

  function comment(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await addPageComment(pageId, body);
      setNotice(result.message || result.error || "");
      if (result.ok) setBody("");
    });
  }

  return (
    <section className="mt-10 border-t border-rule pt-8" aria-label="تفاعل المجتمع">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!signedIn || pending} onClick={like} className="btn btn-ghost">
          {isLiked ? "♥ أعجبك" : "♡ إعجاب"} <span dir="ltr">{likes}</span>
        </button>
        <button type="button" disabled={!signedIn || pending} onClick={follow} className="btn btn-ghost">
          {isFollowing ? "تتابع الصفحة" : "متابعة الصفحة"} · <span dir="ltr">{followers}</span>
        </button>
        {!signedIn && <span className="text-xs text-ink-3">سجّل الدخول للتفاعل مع الصفحة.</span>}
      </div>

      <div className="mt-8">
        <h3 className="display text-xl font-bold">التعليقات</h3>
        {comments.length ? (
          <div className="mt-4 space-y-3">
            {comments.map((item) => (
              <article key={item.id} className="border border-rule p-4">
                <p className="text-sm font-semibold">{item.name} <span className="text-xs text-ink-3" dir="ltr">@{item.username}</span></p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{item.body}</p>
              </article>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-ink-3">لا توجد تعليقات منشورة حتى الآن.</p>}
        {signedIn && (
          <form onSubmit={comment} className="mt-5 flex flex-col gap-3">
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={3} placeholder="اكتب تعليقًا محترمًا..." className="field w-full resize-y" />
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn btn-primary" disabled={pending || body.trim().length < 2}>إرسال التعليق</button>
              <span className="text-xs text-ink-3">التعليقات الجديدة تظهر بعد المراجعة.</span>
            </div>
          </form>
        )}
        {notice && <p role="status" className="mt-3 text-sm text-ink-2">{notice}</p>}
      </div>
    </section>
  );
}
