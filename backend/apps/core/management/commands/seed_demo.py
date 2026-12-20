from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from apps.blog.models import BlogCategory, BlogPost, Tag
from apps.core.models import FAQ, SiteSettings, Stat, Value
from apps.portal.models import RequestMessage, ServiceRequest
from apps.portfolio.models import Project, ProjectCategory, Technology
from apps.services.models import Service
from apps.team.models import TeamMember
from apps.testimonials.models import Testimonial

SERVICES = [
    ("Web Development", "Fast, secure websites and web apps your customers actually enjoy using.", "Globe", "From NPR 60,000",
     "Company and business websites\nWeb apps and customer portals\nAdmin dashboards\nSEO-ready, mobile-first builds\nHosting and deployment setup"),
    ("Mobile App Development", "Android and iOS apps from one codebase, built to feel native.", "Smartphone", "From NPR 150,000",
     "Android and iOS apps\nPush notifications\nPayments and wallet integration\nOffline-friendly design\nApp store publishing"),
    ("UI/UX Design", "Research-led interface design that turns visitors into customers.", "Palette", "From NPR 35,000",
     "User research and journey maps\nWireframes and clickable prototypes\nDesign systems\nUsability testing\nHand-off ready files"),
    ("Custom Software and ERP", "Software shaped around how your business really works.", "Layers", "From NPR 250,000",
     "Inventory, billing and HR systems\nSchool and clinic management\nReports and analytics\nRole-based access\nData migration"),
    ("E-commerce Solutions", "Online shops with local payment options and delivery tracking.", "Rocket", "From NPR 90,000",
     "Product and order management\neSewa, Khalti and card payments\nDelivery and stock tracking\nDiscounts and coupons\nSales reports"),
    ("Cloud and DevOps", "Reliable hosting, backups and deployments so you can stop worrying.", "Cloud", "From NPR 25,000",
     "Cloud hosting setup\nCI/CD pipelines\nBackups and monitoring\nSpeed and uptime tuning\nDomain and email setup"),
    ("IT Consulting", "Straight answers on tools, costs and what to build first.", "Lightbulb", "From NPR 15,000",
     "Technology roadmap\nVendor and tool selection\nProject and budget review\nTeam training\nDigital strategy"),
    ("Cybersecurity Audits", "Find the weak spots before someone else does.", "Shield", "From NPR 40,000",
     "Website and server security review\nPenetration testing\nSecure code review\nStaff awareness sessions\nFix-up support"),
]


class Command(BaseCommand):
    help = "Loads DEMO content (replace it in the dashboard). Use --content-only to skip creating demo login accounts."

    def add_arguments(self, parser):
        parser.add_argument("--content-only", action="store_true")

    def handle(self, *args, **opts):
        User = get_user_model()
        admin = User.objects.filter(role="admin").first()
        if not opts["content_only"]:
            admin = admin or User.objects.create_superuser("admin", "admin@example.com", "ChangeMe12345!", role="admin", first_name="Site", last_name="Admin")
            if not User.objects.filter(username="staff").exists():
                User.objects.create_user("staff", "staff@example.com", "StaffPass12345!", role="editor", first_name="Sita", last_name="Staff")
            if not User.objects.filter(email="customer@example.com").exists():
                User.objects.create_user("customer@example.com", "customer@example.com", "DemoCustomer123!", role="customer", first_name="Demo", last_name="Customer", company="Demo Traders")

        s = SiteSettings.load()
        s.company_name = s.company_name or "Digital Solutions"
        s.tagline = "Software studio in Pokhara, Nepal"
        s.hero_title = "Software your business can grow on."
        s.hero_subtitle = "Websites, mobile apps and custom systems for Nepali businesses, built by a team you can actually talk to."
        s.intro = "We are a small, senior team of developers and designers in Pokhara. We build websites, apps and internal systems, quote in NPR, and stay around after launch."
        s.background = "Digital Solutions started with a simple idea: local businesses deserve software as good as anything built abroad, with support in their own timezone and language.\n\nToday we work with shops, schools, clinics and start-ups, from a first website to full management systems."
        s.mission = "Make good software affordable and dependable for businesses in Nepal."
        s.vision = "A Nepal where every business, big or small, runs on tools that work."
        s.email, s.phone, s.whatsapp = "hello@example.com", "+977 9800000000", "9779800000000"
        s.address, s.working_hours = "Lakeside, Pokhara, Nepal", "Sun to Fri, 10:00 to 18:00"
        s.meta_description = "Web development, mobile apps, UI/UX design and custom software for businesses in Nepal."
        s.save()

        for i, (v, l) in enumerate([("40+", "Projects delivered"), ("25+", "Happy clients"), ("5 yrs", "Building software"), ("24h", "Reply time")]):
            Stat.objects.get_or_create(label=l, defaults={"value": v, "order": i})
        for i, (t, d) in enumerate([
            ("Clear", "Plain-language quotes and honest timelines."),
            ("Dependable", "We stay around after launch."),
            ("Craft", "Careful work, tested before it ships."),
            ("Local", "Built for how Nepali businesses operate."),
        ]):
            Value.objects.get_or_create(title=t, defaults={"description": d, "order": i})

        for i, (t, d, icon, price, feats) in enumerate(SERVICES):
            Service.objects.get_or_create(title=t, defaults={"short_description": d, "icon": icon, "starting_price": price, "features": feats, "order": i,
                                                             "description": f"{d} Tell us what you need and we'll send a fixed quote."})

        for i, (q, a) in enumerate([
            ("How much does a website or app cost?", "It depends on scope. Our services show starting prices in NPR, and every request gets a fixed quote after we understand your needs."),
            ("How long does a project take?", "A business website usually takes 2 to 4 weeks. Apps and custom systems take 6 to 16 weeks depending on features."),
            ("Do you offer support after launch?", "Yes. Every project includes a support period, and monthly maintenance plans are available."),
            ("Do I own the source code?", "Yes. When the project is paid for, the code and designs are yours."),
            ("Can you work with our existing system?", "Often, yes. We can extend, fix or modernise an existing website or app after a short review."),
        ]):
            FAQ.objects.get_or_create(question=q, defaults={"answer": a, "order": i})

        techs = {n: Technology.objects.get_or_create(name=n)[0] for n in ["React", "Django", "PostgreSQL", "Flutter", "Figma", "Node.js"]}
        cats = {n: ProjectCategory.objects.get_or_create(name=n)[0] for n in ["Web apps", "Mobile apps", "E-commerce", "Design"]}
        for title, summary, cat, tl, feat in [
            ("Lakeside Stay Booking", "Booking engine and admin panel for a lakeside hotel.", "Web apps", ["React", "Django", "PostgreSQL"], True),
            ("Himal Mart", "E-commerce store with eSewa and Khalti checkout.", "E-commerce", ["React", "Django"], True),
            ("Shikshya School Manager", "Attendance, fees and results for a private school.", "Web apps", ["Django", "PostgreSQL"], True),
            ("Trek Buddy App", "Trail guide and offline maps for trekkers.", "Mobile apps", ["Flutter", "Node.js"], False),
            ("Clinic Care Portal", "Appointments and patient records for a clinic.", "Web apps", ["React", "Django"], False),
            ("Everest Fresh Brand and UI", "Brand refresh and app design for a grocery delivery start-up.", "Design", ["Figma"], False),
        ]:
            p, _ = Project.objects.get_or_create(title=title, defaults={"summary": summary, "category": cats[cat], "is_featured": feat,
                                                                       "description": f"{summary}\n\nThis is demo content. Replace it with your real projects from the dashboard."})
            p.technologies.set([techs[t] for t in tl])

        bc = {n: BlogCategory.objects.get_or_create(name=n)[0] for n in ["Web", "Business", "Security"]}
        tag = Tag.objects.get_or_create(name="Tips")[0]
        for title, cat, body in [
            ("5 signs your business needs a custom system", "Business", "<p>Spreadsheets everywhere? Double data entry? Here is how to tell it is time for custom software.</p><h2>1. You re-type the same data</h2><p>If staff copy information between tools, that is time and mistakes you can remove.</p>"),
            ("A simple website security checklist", "Security", "<p>Ten checks every business website should pass before launch.</p><h2>Use HTTPS everywhere</h2><p>It protects your visitors and helps your search ranking.</p>"),
            ("Why mobile-first matters in Nepal", "Web", "<p>Most visitors browse on phones, often on slower networks.</p><h2>Design for the phone first</h2><p>Fast pages and thumb-friendly buttons win customers.</p>"),
        ]:
            post, _ = BlogPost.objects.get_or_create(title=title, defaults={"content": body, "category": bc[cat], "status": "published", "author": admin})
            post.tags.set([tag])

        for i, (n, r, b) in enumerate([
            ("Aarav Sharma", "Founder and Lead Developer", "Builds web platforms and keeps the servers running."),
            ("Sita Gurung", "UI/UX Designer", "Turns messy ideas into clear, friendly interfaces."),
            ("Rohan Thapa", "Mobile Developer", "Ships Android and iOS apps that feel fast."),
            ("Maya Rai", "Project Manager", "Keeps every project on time and everyone informed."),
        ]):
            TeamMember.objects.get_or_create(name=n, defaults={"role": r, "bio": b, "order": i})
        for i, (n, c, m) in enumerate([
            ("Demo Client One", "Demo Traders", "Replace this demo testimonial with a real client quote from the dashboard."),
            ("Demo Client Two", "Demo School", "Another placeholder. Real quotes build trust, so add yours."),
            ("Demo Client Three", "Demo Clinic", "A third placeholder testimonial for the homepage layout."),
        ]):
            Testimonial.objects.get_or_create(client_name=n, defaults={"company": c, "message": m, "order": i})

        cust = User.objects.filter(email="customer@example.com").first()
        if cust and not ServiceRequest.objects.filter(customer=cust).exists():
            req = ServiceRequest.objects.create(customer=cust, service=Service.objects.first(), title="Website for my trading company",
                                                description="We need a 5-page website with a contact form and product catalogue.", budget="50k_150k", status="in_review")
            RequestMessage.objects.create(request=req, author=cust, body="Hi! Could you share an estimated timeline?")
        self.stdout.write(self.style.SUCCESS("Demo content loaded."))
        if not opts["content_only"]:
            self.stdout.write("Logins (CHANGE OR DELETE before going live):\n  admin    / ChangeMe12345!\n  staff    / StaffPass12345!\n  customer@example.com / DemoCustomer123!")
