import { Link } from "react-router-dom";
import Seo from "../components/Seo";

export default function NotFound() {
  return (
    <section className="wrap py-28">
      <Seo title="Page not found" />
      <h1 className="page-title">We can't find that page</h1>
      <p className="mt-4 max-w-md text-xl text-stone">The link may be old or mistyped. Head back home and try again.</p>
      <Link to="/" className="btn btn-dark mt-8">Back to home</Link>
    </section>
  );
}
