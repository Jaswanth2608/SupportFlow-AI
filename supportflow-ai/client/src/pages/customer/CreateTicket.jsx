import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Send, Loader2, Paperclip, X, FileText, Image } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '../../utils/constants';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_ACCEPT = '.pdf,.png,.jpg,.jpeg';
const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageType(type) {
  return type === 'image/png' || type === 'image/jpeg';
}

export default function CreateTicket() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    subject: '',
    description: '',
    category: 'general',
    priority: 'medium',
  });
  const [attachment, setAttachment] = useState(null);
  const [attachmentError, setAttachmentError] = useState('');
  const fileInputRef = useRef(null);
  const idempotencyKeyRef = useRef(null);

  // Generate or reuse idempotency key
  const getIdempotencyKey = useCallback(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = 'idem-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    }
    return idempotencyKeyRef.current;
  }, []);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setAttachmentError('');
    setAttachment(null);

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setAttachmentError('Only PDF, PNG, JPG, and JPEG files are allowed.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setAttachmentError(`File too large. Maximum size is 10 MB. Your file: ${formatFileSize(file.size)}`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setAttachment(file);
  };

  const removeFile = () => {
    setAttachment(null);
    setAttachmentError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAttachmentError('');
    setLoading(true);
    try {
      if (!user?.id) {
        throw new Error('You must be signed in to create a ticket');
      }
      let ticket;
      const idempotencyKey = getIdempotencyKey();
      const headers = { 'x-idempotency-key': idempotencyKey };

      if (attachment) {
        const formData = new FormData();
        formData.append('subject', form.subject);
        formData.append('description', form.description);
        formData.append('category', form.category);
        formData.append('priority', form.priority);
        formData.append('customer_id', user.id);
        formData.append('customer_name', user.name);
        formData.append('customer_email', user.email);
        formData.append('attachment', attachment);
        ticket = await api.tickets.createWithPdf(formData, headers);
      } else {
        ticket = await api.tickets.create({
          ...form,
          customer_id: user.id,
          customer_name: user.name,
          customer_email: user.email,
        }, headers);
      }

      // Reset idempotency key for next submission
      idempotencyKeyRef.current = null;

      navigate(`/tickets/${ticket.id}`);
    } catch (err) {
      // Don't reset key on error - allows retry with same key
      setError(err.message || 'Failed to create ticket');
    } finally {
      setLoading(false);
    }
  };

  const isImage = attachment && isImageType(attachment.type);

  return (
    <div className="p-5 lg:p-6 max-w-3xl mx-auto space-y-5">
      <PageHeader
        title="Create Ticket"
        subtitle="Describe your issue and our AI will help find a solution"
        actions={
          <button onClick={() => navigate(-1)} className="btn-ghost">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        }
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-5"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className="label">Subject</label>
            <input
              name="subject"
              value={form.subject}
              onChange={handleChange}
              className="input"
              placeholder="Brief description of your issue"
              required
            />
          </div>

          <div>
            <label className="label">Description</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              className="input min-h-[140px] resize-none"
              placeholder="Provide details about your issue..."
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Category</label>
              <select name="category" value={form.category} onChange={handleChange} className="input">
                {TICKET_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select name="priority" value={form.priority} onChange={handleChange} className="input">
                {TICKET_PRIORITIES.map(p => (
                  <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Attachment */}
          <div>
            <label className="label">Attachment (optional)</label>
            {!attachment ? (
              <label className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-surface-600 hover:border-blue-500/40 bg-surface-800/40 cursor-pointer transition-colors group">
                <Paperclip className="w-5 h-5 text-surface-400 group-hover:text-blue-400 transition-colors" />
                <div className="text-sm">
                  <span className="text-surface-300 group-hover:text-white transition-colors">Attach file (PDF, PNG, JPG)</span>
                  <span className="text-surface-500 ml-2">Max 10 MB</span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ALLOWED_ACCEPT}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/60 border border-surface-600">
                {isImage ? (
                  <Image className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                ) : (
                  <FileText className="w-5 h-5 text-blue-400 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{attachment.name}</p>
                  <p className="text-xs text-surface-400">
                    {formatFileSize(attachment.size)}
                    {isImage ? ' — Image (OCR)' : ' — PDF'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={removeFile}
                  className="p-1 rounded-lg hover:bg-surface-700 text-surface-400 hover:text-red-400 transition-colors"
                  aria-label="Remove attachment"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {attachmentError && (
              <p className="mt-2 text-xs text-red-400">{attachmentError}</p>
            )}
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-4 h-4" />
                Submit Ticket
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
