// The message form on the Contacts page. Messages go to the portal's Website Messages page and
// by email to the college office. If sending fails, the visitor keeps her text and is given the phone number.
import { useState, type FormEvent } from "react";
import { api, ApiRequestError } from "../../api/client";
import OfficePhone from "../../components/OfficePhone";
import { useSite } from "../../siteContent/usePageContent";

const empty = { name: "", phone: "", email: "", subject: "", message: "" };

const ContactForm = () => {
  const { email } = useSite();
  const [values, setValues] = useState(empty);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const update = (field: keyof typeof empty, value: string) => setValues({ ...values, [field]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setErrors([]);
    try {
      await api("/contact", { method: "POST", body: values });
      setSent(true);
      setValues(empty);
    } catch (err) {
      const details = err instanceof ApiRequestError ? err.details.map((d) => d.message) : [];
      const message = err instanceof Error ? err.message : "Your message could not be sent.";
      setErrors(details.length > 0 ? details : [message]);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="contact__sent" role="status">
        <p>Thank you. Your message has been sent, and we will reply by email.</p>
        <button type="button" className="contact__button" onClick={() => setSent(false)}>
          Send another message
        </button>
      </div>
    );
  }

  // The lengths match the backend's checks (backend/src/modules/contact/contact.routes.ts).
  return (
    <form className="contact__fields" onSubmit={handleSubmit}>
      <label>
        Your name
        <input autoComplete="name" value={values.name} onChange={(e) => update("name", e.target.value)} required minLength={2} maxLength={120} />
      </label>
      <label>
        Email
        <input type="email" autoComplete="email" value={values.email} onChange={(e) => update("email", e.target.value)} required maxLength={254} />
      </label>
      <label>
        Phone (optional)
        <input type="tel" autoComplete="tel" value={values.phone} onChange={(e) => update("phone", e.target.value)} maxLength={20} />
      </label>
      <label>
        Subject
        <input value={values.subject} onChange={(e) => update("subject", e.target.value)} required minLength={3} maxLength={120} />
      </label>
      <label>
        Message
        <textarea rows={6} value={values.message} onChange={(e) => update("message", e.target.value)} required minLength={10} maxLength={5000} />
      </label>

      {errors.length > 0 && (
        <div className="contact__error" role="alert">
          <p>Your message was not sent.</p>
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
          <p>
            You can also call <OfficePhone /> or write to{" "}
            <a href={`mailto:${email}`}>{email}</a>.
          </p>
        </div>
      )}

      <button type="submit" className="contact__button" disabled={sending}>
        {sending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
};

export default ContactForm;
