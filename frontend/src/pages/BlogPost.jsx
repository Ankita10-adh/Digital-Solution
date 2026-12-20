import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import DOMPurify from "dompurify";
import Seo from "../components/Seo";
import { PostRow, fmtDate } from "../components/Cards";
import { ErrorState, Loading } from "../components/States";
import { useGet } from "../api/hooks";
import NotFound from "./NotFound";

export default function BlogPost() {
  const { slug } = useParams();
  const { data: post, isLoading, error } = useGet(`/blog/posts/${slug}/`);
  const related = useGet(`/blog/posts/${slug}/related/`, null, { enabled: !!post });
  if (isLoading) return <div className="wrap"><Loading /></div>;
  if (error?.response?.status === 404) return <NotFound />;
  if (error) return <div className="wrap"><ErrorState /></div>;
  // The server already sanitizes; this is a second layer of defence.
  const html = DOMPurify.sanitize(post.content);
  return (
    <>
      <Seo title={post.meta_title || post.title} description={post.meta_description || post.excerpt} image={post.cover_image} type="article" />
      <article className="wrap py-14">
        <Link to="/blog" className="inline-flex items-center gap-1 font-display text-moss hover:underline"><ArrowLeft className="h-4 w-4" /> All posts</Link>
        <h1 className="page-title mt-4 max-w-3xl">{post.title}</h1>
        <p className="mt-4 flex flex-wrap gap-x-4 font-display text-sm text-stone">
          <time dateTime={post.published_at}>{fmtDate(post.published_at)}</time>
          {post.author_name && <span>By {post.author_name}</span>}
          {post.category && <Link to={`/blog?category=${post.category.slug}`} className="hover:text-night">{post.category.name}</Link>}
          <span>{post.reading_time} min read</span>
        </p>
        {post.cover_image && <img src={post.cover_image} alt="" className="mt-8 max-h-[30rem] w-full rounded-xl object-cover" />}
        <div className="article mt-8" dangerouslySetInnerHTML={{ __html: html }} />
        {post.tags.length > 0 && <div className="mt-8 flex flex-wrap gap-1.5">{post.tags.map((t) => <span key={t.id} className="tag">{t.name}</span>)}</div>}
      </article>
      {related.data?.length > 0 && (
        <section className="wrap pb-10">
          <h2 className="text-2xl font-bold">Keep reading</h2>
          <div className="mt-4 border-b border-mist">{related.data.map((p) => <PostRow key={p.id} post={p} />)}</div>
        </section>
      )}
    </>
  );
}
