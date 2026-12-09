import React, { useState, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNotesStore } from '../store/notesStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { 
  Pin, 
  Trash2, 
  CheckSquare, 
  Square, 
  Calendar, 
  Plus, 
  User, 
  Bell, 
  StickyNote,
  AlertTriangle 
} from 'lucide-react';

export const Notes = () => {
  const { currentUser, assignees } = useAuthStore();
  const { notes, addNote, deleteNote, togglePin, toggleComplete } = useNotesStore();

  const [isOpen, setIsOpen] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [noteDate, setNoteDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [assignedTo, setAssignedTo] = useState('');
  const [isReminder, setIsReminder] = useState(false);
  const [dueDate, setDueDate] = useState('');

  const openNewModal = () => {
    setAssignedTo('');
    setIsOpen(true);
  };

  const isFormValid = Boolean(
    title.trim() &&
    noteDate &&
    assignedTo &&
    body.trim() &&
    (!isReminder || dueDate)
  );

  // Separating notes and reminders
  const pinnedNotes = useMemo(() => notes.filter(n => n.is_pinned), [notes]);
  const activeReminders = useMemo(() => notes.filter(n => n.due_date && !n.is_completed), [notes]);
  const completedReminders = useMemo(() => notes.filter(n => n.due_date && n.is_completed), [notes]);
  const normalNotes = useMemo(() => notes.filter(n => !n.is_pinned && !n.due_date), [notes]);

  const handleFormSubmit = (e) => {
    e.preventDefault();

    addNote({
      date: noteDate,
      title,
      body,
      is_pinned: !isReminder, // Default notes to pinned, reminders to unpinned unless adjusted
      assigned_to: assignedTo,
      due_date: isReminder ? dueDate : ''
    }, currentUser);

    setIsOpen(false);
    setTitle('');
    setBody('');
    setDueDate('');
    setIsReminder(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Daily Notes & Reminders</h1>
          <p className="text-xs text-gray-400 mt-1">Calendar notes, pins, and due-date alerts for shop management workflows.</p>
        </div>
        <button 
          onClick={openNewModal}
          className="flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>New Note / Reminder</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Pinned & General Notes */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Pinned Board */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Pin className="w-4 h-4 text-brand-primary" />
              <span>Pinned Dashboard Alerts</span>
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pinnedNotes.length > 0 ? (
                pinnedNotes.map(note => (
                  <div key={note.id} className="bg-glass border border-brand-primary/25 rounded-2xl p-5 space-y-3 shadow-lg relative group">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white leading-tight">{note.title}</h4>
                      <span className="text-[9px] uppercase font-bold text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded-full">
                        {note.assigned_to}
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed font-sans">{note.body}</p>
                    <div className="flex items-center justify-between text-[10px] text-gray-500 pt-2 border-t border-white/5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-gray-500" />
                        <span>Date: {note.date}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => togglePin(note.id, currentUser)}
                          className="hover:text-brand-primary font-semibold transition-colors"
                        >
                          Unpin
                        </button>
                        <button 
                          onClick={() => deleteNote(note.id, currentUser)}
                          className="hover:text-brand-danger transition-colors text-gray-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-2 text-center py-8 bg-glass border border-dark-border rounded-2xl text-gray-500 text-xs">
                  No pinned alerts. Memos pinned here are visible on all user dashboards.
                </div>
              )}
            </div>
          </div>

          {/* General Notes Board */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-brand-primary" />
              <span>General Notes Calendar</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {normalNotes.length > 0 ? (
                normalNotes.map(note => (
                  <div key={note.id} className="bg-glass border border-dark-border rounded-2xl p-5 space-y-3 shadow-md relative group">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white leading-tight">{note.title}</h4>
                      <span className="text-[9px] uppercase font-bold text-gray-400 bg-white/5 px-2 py-0.5 rounded-full">
                        {note.assigned_to}
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed">{note.body}</p>
                    <div className="flex items-center justify-between text-[10px] text-gray-500 pt-2 border-t border-white/5">
                      <span>Date: {note.date}</span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => togglePin(note.id, currentUser)}
                          className="hover:text-brand-primary font-semibold transition-colors"
                        >
                          Pin Note
                        </button>
                        <button 
                          onClick={() => deleteNote(note.id, currentUser)}
                          className="hover:text-brand-danger transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-2 text-center py-8 bg-glass border border-dark-border rounded-2xl text-gray-500 text-xs">
                  No generic logs recorded.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Reminders Tasks list */}
        <div className="bg-glass border border-dark-border rounded-3xl p-6 shadow-xl space-y-6">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2 border-b border-dark-border pb-2">
            <Bell className="w-4 h-4 text-brand-warning" />
            <span>Reminders & Deadlines</span>
          </h3>

          {/* Active reminders */}
          <div className="space-y-3">
            <h4 className="text-[10px] font-bold text-brand-warning uppercase">Active Checklist</h4>
            {activeReminders.length > 0 ? (
              activeReminders.map(rem => {
                const isOverdue = rem.due_date < new Date().toISOString().split('T')[0];
                return (
                  <div key={rem.id} className={`p-3 bg-white/2 border rounded-xl flex items-start gap-3 justify-between ${
                    isOverdue ? 'border-brand-danger/20 bg-rose-950/5' : 'border-white/5'
                  }`}>
                    <div className="flex gap-2.5 items-start">
                      <button 
                        onClick={() => toggleComplete(rem.id, currentUser)}
                        className="text-gray-400 hover:text-brand-success mt-0.5"
                      >
                        <Square className="w-4 h-4" />
                      </button>
                      <div>
                        <h5 className="text-xs font-bold text-white leading-tight">{rem.title}</h5>
                        <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">{rem.body}</p>
                        
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`text-[9px] font-semibold flex items-center gap-0.5 ${
                            isOverdue ? 'text-brand-danger' : 'text-gray-400'
                          }`}>
                            Due: {rem.due_date} {isOverdue && '(Overdue)'}
                          </span>
                          <span className="text-[9px] text-brand-primary bg-brand-primary/10 px-1.5 py-0.2 rounded-full font-bold">
                            {rem.assigned_to}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => deleteNote(rem.id, currentUser)}
                      className="text-gray-500 hover:text-brand-danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-6 text-gray-500 text-[10px] italic bg-white/2 border border-white/5 rounded-xl">
                No active task items.
              </div>
            )}
          </div>

          {/* Completed reminders */}
          <div className="space-y-3 pt-4 border-t border-dark-border">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase">Completed Task Logs</h4>
            {completedReminders.length > 0 ? (
              completedReminders.map(rem => (
                <div key={rem.id} className="p-2 bg-white/1 border border-white/2 rounded-xl flex items-center justify-between opacity-50">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => toggleComplete(rem.id, currentUser)}
                      className="text-brand-success"
                    >
                      <CheckSquare className="w-4 h-4" />
                    </button>
                    <span className="text-xs line-through text-gray-400 font-semibold">{rem.title}</span>
                  </div>
                  <button 
                    onClick={() => deleteNote(rem.id, currentUser)}
                    className="text-gray-500 hover:text-brand-danger"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            ) : (
              <div className="text-center py-3 text-gray-600 text-[9px] italic">No completed tasks yet.</div>
            )}
          </div>
        </div>
      </div>

      {/* Entry Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Create Note or Task Reminder"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Record Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button 
                type="button"
                onClick={() => setIsReminder(false)}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  !isReminder 
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary' 
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                Sticky Note
              </button>
              <button 
                type="button"
                onClick={() => setIsReminder(true)}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  isReminder 
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary' 
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                Task Reminder
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Title / Subject</label>
            <input 
              type="text" 
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Clean physical registers"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date Created</label>
              <input 
                type="date" 
                required
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">Assignee</label>
              <select 
                required
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="" disabled>
                  {assignees.length === 0 ? 'No active users found' : 'Select assignee...'}
                </option>
                {assignedTo && !assignees.some(a => a.name === assignedTo) && (
                  <option value={assignedTo}>{assignedTo}</option>
                )}
                {assignees.map(a => (
                  <option key={a.id} value={a.name}>{a.name} ({a.role})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Conditional due date picker */}
          {isReminder && (
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Due Date Deadline</label>
              <input 
                type="date" 
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Body Context</label>
            <textarea 
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Enter context, details, checklist details..."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-24 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button 
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={!isFormValid}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              Save Record
            </button>
          </div>
        </form>
      </EntryFormModal>
    </div>
  );
};
export default Notes;
