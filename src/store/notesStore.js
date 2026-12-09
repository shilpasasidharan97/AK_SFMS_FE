import { create } from 'zustand';
import client from '../api/client';
import { useFinanceStore } from './financeStore';
import { getTodayLocalStr } from '../utils/dateUtils';

export const useNotesStore = create((set, get) => {
  return {
    notes: [],

    fetchNotes: async () => {
      try {
        const response = await client.get('notes/');
        set({ notes: response.data });
      } catch (err) {
        console.error('Failed to fetch notes:', err);
      }
    },

    addNote: async (noteData, user) => {
      const payload = {
        date: noteData.date || getTodayLocalStr(),
        title: noteData.title,
        body: noteData.body,
        is_pinned: !!noteData.is_pinned,
        assigned_to: noteData.assigned_to || '',
        due_date: noteData.due_date || null,
        is_completed: false
      };

      try {
        const response = await client.post('notes/', payload);
        
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Added note: ${noteData.title}`, 'Note', response.data.id);
        
        await get().fetchNotes();
        financeStore.setToast({ type: 'success', message: 'Note added successfully' });
        return response.data;
      } catch (err) {
        console.error('Failed to add note:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to add note';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
      }
    },

    updateNote: async (noteId, updatedData, user) => {
      try {
        const response = await client.patch(`notes/${noteId}/`, updatedData);
        
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Updated note: ${response.data.title}`, 'Note', noteId);
        
        await get().fetchNotes();
      } catch (err) {
        console.error('Failed to update note:', err);
      }
    },

    deleteNote: async (noteId, user) => {
      const target = get().notes.find(n => n.id === noteId);
      try {
        await client.delete(`notes/${noteId}/`);
        
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Deleted note: ${target?.title}`, 'Note', noteId);
        
        await get().fetchNotes();
        financeStore.setToast({ type: 'warning', message: 'Note deleted' });
      } catch (err) {
        console.error('Failed to delete note:', err);
      }
    },

    togglePin: async (noteId, user) => {
      const target = get().notes.find(n => n.id === noteId);
      if (!target) return;
      
      const updatedStatus = !target.is_pinned;
      try {
        await client.patch(`notes/${noteId}/`, { is_pinned: updatedStatus });
        
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `${updatedStatus ? 'Pinned' : 'Unpinned'} note: ${target.title}`, 'Note', noteId);
        
        await get().fetchNotes();
      } catch (err) {
        console.error('Failed to toggle pin status:', err);
      }
    },

    toggleComplete: async (noteId, user) => {
      const target = get().notes.find(n => n.id === noteId);
      if (!target) return;

      const updatedStatus = !target.is_completed;
      try {
        await client.patch(`notes/${noteId}/`, { is_completed: updatedStatus });
        
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Marked reminder: "${target.title}" as ${updatedStatus ? 'completed' : 'incomplete'}`, 'Note', noteId);
        
        await get().fetchNotes();
      } catch (err) {
        console.error('Failed to toggle complete status:', err);
      }
    }
  };
});
