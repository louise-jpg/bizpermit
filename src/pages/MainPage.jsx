import { Link } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { formatCurrency } from '../utils/permitUtils';

const services = [
  { icon: '📄', title: 'New Business Permit Application' },
  { icon: '🔁', title: 'Business Permit Renewal' },
  { icon: '📌', title: 'Transfer of Business Location or Ownership' },
  { icon: '➕', title: 'Additional Line of Business Filing' },
  { icon: '📂', title: 'PDF Requirement Uploads' },
  { icon: '📊', title: 'Application Tracking and Analytics' },
];

const highlights = [
  {
    icon: '⚡',
    title: 'Guided Permit Flow',
    text: 'The system follows the Citizens Charter flow so applicants and staff see the same step-by-step process.',
  },
  {
    icon: '📂',
    title: 'Type-Based Requirements',
    text: 'The platform shows requirement lists for new, renewal, transfer, and additional applications.',
  },
  {
    icon: '🧮',
    title: 'Provisional Assessment Guide',
    text: 'The system computes a guide amount from declared capitalization, gross sales, and business area while staff validates the final assessment.',
  },
  {
    icon: '📈',
    title: 'Shared Monitoring',
    text: 'Owners, staff, and admin monitor records, reports, and permit activity inside the same portal.',
  },
];

const faqs = [
  {
    question: 'Who uses the portal?',
    answer:
      'Business owners use the portal to file applications, upload PDF requirements, and monitor status updates, while staff and admin use it to review, assess, and report permit activity.',
  },
  {
    question: 'Can I upload supporting requirements?',
    answer:
      'Yes. The application form accepts PDF copies of the requirements based on whether the request is new, renewal, transfer, or additional.',
  },
  {
    question: 'How does the assessment work if the exact ordinance copy is unavailable?',
    answer:
      'The system shows a provisional assessment guide from the declared capitalization, gross sales or receipts, employee count, and business area. Staff still validates the final amount before release.',
  },
  {
    question: 'How do I check my application?',
    answer:
      'After signing in, you can monitor your queue number, current status, schedule, staff remarks, and permit records in the owner dashboard.',
  },
];

function RequirementCard({ title, items = [] }) {
  return (
    <article className="requirements-card">
      <h3>{title}</h3>
      <ul className="requirements-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  );
}

export default function MainPage() {
  const { content, publicAnnouncement } = useAppContext();
  const requirements = content?.requirements || {};
  const fees = content?.fees || {};

  return (
    <div className="main-page">
      <header className="site-header">
        <div className="brand-block">
          <img src="/logo.png" alt="BizPermit Logo" className="brand-logo" />
          <div className="brand-text">
            <div className="brand-title">BIZ PERMIT</div>
            <div className="brand-subtitle">SAN JUAN LA UNION</div>
          </div>
        </div>

        <nav className="site-nav">
          <a href="#home">Home</a>
          <a href="#services">Services</a>
          <a href="#requirements">Requirements</a>
          <a href="#fees">Fees</a>
          <a href="#about">About Us</a>
          <a href="#faq">FAQs</a>
          <a href="#contact">Contact Us</a>
        </nav>

        <div className="site-actions">
          <Link className="phone-btn" to="/login">
            Go to Portal
          </Link>
        </div>
      </header>

      <section className="hero-section" id="home">
        <div className="hero-overlay">
          <p className="hero-kicker">Online Business Permit and Licensing Portal for</p>
          <h1>SAN JUAN, LA UNION</h1>
          <p className="hero-copy">
            The platform guides applications, requirement uploads, provisional assessments, and permit monitoring in one portal.
          </p>

          <div className="hero-actions">
            <Link to="/login" className="cta-btn cta-orange">
              APPLY NOW
            </Link>
            <a href="#requirements" className="cta-btn cta-blue">
              VIEW REQUIREMENTS
            </a>
          </div>
        </div>
      </section>

      {publicAnnouncement ? (
        <section style={{ padding: '20px 24px 0' }}>
          <div
            className="requirements-card full"
            style={{ maxWidth: '1200px', margin: '0 auto', background: '#eff6ff' }}
          >
            <h3>Public Announcement</h3>
            <p style={{ margin: 0, color: '#1e293b' }}>{publicAnnouncement}</p>
          </div>
        </section>
      ) : null}

      <section className="highlights-strip">
        {highlights.map((item) => (
          <article key={item.title} className="highlight-item">
            <div className="highlight-icon">{item.icon}</div>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </section>

      <section className="services-section" id="services">
        <div className="section-heading">
          <span className="line" />
          <div>
            <h2>Our Services</h2>
            <p>The platform supports applicants, staff, and administrators in one workflow.</p>
          </div>
          <span className="line" />
        </div>

        <div className="services-grid">
          {services.map((service) => (
            <article key={service.title} className="service-card">
              <div className="service-icon">{service.icon}</div>
              <h3>{service.title}</h3>
            </article>
          ))}
        </div>
      </section>

      <section className="requirements-section" id="requirements">
        <div className="section-heading">
          <span className="line" />
          <div>
            <h2>Citizens Charter and Requirements</h2>
            <p>The guide reflects the San Juan, La Union application flow and requirement groups.</p>
          </div>
          <span className="line" />
        </div>

        <div className="requirements-card full">
          <h3>Citizens Charter Flow</h3>
          <ol className="charter-list">
            {(requirements.citizensCharter || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>

        <div className="requirements-grid">
          <RequirementCard title="Requirements for New Business" items={requirements.newBusiness || []} />
          <RequirementCard title="Requirements for Renewal" items={requirements.renewal || []} />
          <RequirementCard title="Requirements for Transfer" items={requirements.transfer || []} />
          <RequirementCard title="Requirements for Additional Activity" items={requirements.additional || []} />
        </div>

        <div className="verification-wrap">
          <article className="requirements-card full">
            <h3>Document Verification Checklist</h3>
            <p className="requirements-note">
              This checklist helps the applicant and the staff review the same supporting documents.
            </p>
            <ul className="requirements-list two-col">
              {(requirements.verification || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <section className="requirements-section" id="fees">
        <div className="section-heading">
          <span className="line" />
          <div>
            <h2>Fees and Assessment Guide</h2>
            <p>The schedule shows fixed fees, regulatory fees, and the provisional assessment logic used by the system.</p>
          </div>
          <span className="line" />
        </div>

        <div className="requirements-grid">
          <article className="requirements-card">
            <h3>Fixed Rate Fees</h3>
            <ul className="requirements-list">
              {(fees.fixedRate || []).map((item) => (
                <li key={item.id || item.name}>
                  <strong>{item.name}</strong> — {formatCurrency(item.amount)}
                </li>
              ))}
            </ul>
          </article>

          <article className="requirements-card">
            <h3>Regulatory Fees and Charges</h3>
            <ul className="requirements-list">
              {(fees.regulatory || []).map((item) => (
                <li key={item.id || item.name}>
                  <strong>{item.name}</strong> — {formatCurrency(item.amount)}
                </li>
              ))}
            </ul>
          </article>
        </div>

        <div className="requirements-card full">
          <h3>Provisional Municipal Assessment Guide</h3>
          <p className="requirements-note">
            The system computes a guide amount because the exact ordinance copy is not yet available inside the project files.
          </p>
          <ul className="requirements-list">
            {(fees.assessmentRules || []).map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="about-section" id="about">
        <div className="section-heading">
          <span className="line" />
          <div>
            <h2>About Us</h2>
            <p>Learn more about BizPermit San Juan</p>
          </div>
          <span className="line" />
        </div>

        <div className="info-section-grid">
          <div className="info-card wide">
            <h3>Who We Are</h3>
            <p>
              BizPermit San Juan is a local business assistance platform that helps entrepreneurs, startups, and existing establishments process permit applications, renewals, transfers, and additional activities more clearly.
            </p>
            <p>
              The platform keeps the requirement guide, requirement uploads, provisional assessment, staff review, and downloadable reporting in one place.
            </p>
          </div>

          <div className="info-card">
            <h3>Our Mission</h3>
            <p>
              We support local business growth through a guided, transparent, and easy-to-monitor permit process.
            </p>
          </div>

          <div className="info-card">
            <h3>Our Vision</h3>
            <p>
              We serve as a dependable digital partner for business registration and permit processing in San Juan, La Union.
            </p>
          </div>
        </div>
      </section>

      <section className="faq-section" id="faq">
        <div className="section-heading">
          <span className="line" />
          <div>
            <h2>FAQs</h2>
            <p>Common questions from applicants</p>
          </div>
          <span className="line" />
        </div>

        <div className="faq-list">
          {faqs.map((item) => (
            <article key={item.question} className="faq-card">
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="section-heading">
          <span className="line" />
          <div>
            <h2>Contact Us</h2>
            <p>We are ready to help with your business permit concerns.</p>
          </div>
          <span className="line" />
        </div>

        <div className="contact-grid">
          <div className="contact-card">
            <h3>Office Address</h3>
            <p>Municipality of San Juan, La Union</p>
            <p>San Juan Municipal Hall</p>
          </div>

          <div className="contact-card">
            <h3>Phone</h3>
            <p>+63 917 123 4567</p>
            <p>+63 72 123 4567</p>
          </div>

          <div className="contact-card">
            <h3>Email</h3>
            <p>bizpermit@sanjuanlaunion.gov.ph</p>
            <p>support@bizpermit.gov.ph</p>
          </div>

          <div className="contact-card">
            <h3>Office Hours</h3>
            <p>Monday to Friday</p>
            <p>8:00 AM - 5:00 PM</p>
          </div>
        </div>
      </section>
    </div>
  );
}
