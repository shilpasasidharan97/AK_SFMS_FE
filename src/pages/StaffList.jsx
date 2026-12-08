import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useStaffStore } from '../store/staffStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { Plus, Users, UserPlus, Phone, Briefcase, Calendar, BadgeIndianRupee, ChevronRight } from 'lucide-react';

export const StaffList = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { staff, addStaff } = useStaffStore();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('Cashier');
  const [joinDate, setJoinDate] = useState(new Date().toISOString().split('T')[0]);
  const [baseSalary, setBaseSalary] = useState('');

  const activeStaff = staff.filter(s => s.is_active);
  const inactiveStaff = staff.filter(s => !s.is_active);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    addStaff({
      name,
      phone,
      designation,
      join_date: joinDate,
      base_salary: baseSalary
    }, currentUser);
    
    // Clear & close
    setIsOpen(false);
    setName('');
    setPhone('');
    setBaseSalary('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Staff Management</h1>
          <p className="text-xs text-gray-400 mt-1">Manage employee profiles, payroll baselines, and historical log directories.</p>
        </div>
        <button 
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add Staff Profile</span>
        </button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-glass border border-dark-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Total Registers</span>
            <h3 className="text-2xl font-bold font-heading text-white mt-1.5">{staff.length}</h3>
          </div>
          <div className="p-3 bg-green-500/10 rounded-2xl text-brand-primary">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-glass border border-dark-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Active Staff</span>
            <h3 className="text-2xl font-bold font-heading text-brand-success mt-1.5">{activeStaff.length}</h3>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-2xl text-brand-success">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-glass border border-dark-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Inactive / Suspended</span>
            <h3 className="text-2xl font-bold font-heading text-rose-400 mt-1.5">{inactiveStaff.length}</h3>
          </div>
          <div className="p-3 bg-rose-500/10 rounded-2xl text-brand-danger">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Staff Directory Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {staff.map(member => (
          <div 
            key={member.id}
            onClick={() => navigate(`/staff/${member.id}`)}
            className={`bg-glass border rounded-2xl p-5 hover:border-brand-primary/30 hover:bg-slate-900/60 cursor-pointer transition-all duration-300 relative group overflow-hidden ${
              member.is_active ? 'border-dark-border' : 'border-rose-500/15 opacity-60'
            }`}
          >
            <div className="absolute right-4 top-5 text-gray-500 group-hover:text-white transition-colors">
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </div>

            <div className="flex gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white text-lg ${
                member.is_active 
                  ? 'bg-gradient-to-tr from-brand-primary to-emerald-600 shadow-md shadow-green-500/10' 
                  : 'bg-slate-800'
              }`}>
                {member.name[0]}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white leading-none">{member.name}</h3>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                    member.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                  }`}>
                    {member.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1.5 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{member.designation}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{member.phone}</span>
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Joined {member.join_date}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <BadgeIndianRupee className="w-3.5 h-3.5 text-brand-primary" />
                    <span className="text-white font-semibold">₹{member.base_salary.toLocaleString()} / mo</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Staff Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Add Staff Profile"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Full Name</label>
            <input 
              type="text" 
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rohan Mehta"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Phone Number</label>
              <input 
                type="tel" 
                required
                maxLength="10"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Base Monthly Salary (₹)</label>
              <input 
                type="number" 
                required
                min="0"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                placeholder="15000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Designation</label>
              <select 
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="Cashier">Cashier</option>
                <option value="Manager">Manager</option>
                <option value="Delivery Associate">Delivery Associate</option>
                <option value="Security Guard">Security Guard</option>
                <option value="Helper">Helper</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Join Date</label>
              <input 
                type="date" 
                required
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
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
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              Create Profile
            </button>
          </div>
        </form>
      </EntryFormModal>
    </div>
  );
};
export default StaffList;
