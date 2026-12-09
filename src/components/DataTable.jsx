import { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Search, Download, ChevronLeft, ChevronRight } from 'lucide-react';

export const DataTable = ({ 
  columns, 
  data, 
  searchPlaceholder = 'Search records...', 
  searchKey,
  exportFilename = 'records-export.csv',
  enableDateFilter = false,
  dateFilterAccessor = 'date'
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Date range filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Handle Sort Toggle
  const requestSort = (key) => {
    let direction = 'ascending';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
      direction = 'descending';
    }
    setSortConfig({ key, direction });
  };

  // Filter & Sort Data
  const filteredAndSortedData = useMemo(() => {
    let results = [...data];

    // 1. Apply date filter
    if (enableDateFilter) {
      if (startDate) {
        results = results.filter(item => {
          const itemDate = item[dateFilterAccessor];
          return itemDate >= startDate;
        });
      }
      if (endDate) {
        results = results.filter(item => {
          const itemDate = item[dateFilterAccessor];
          return itemDate <= endDate;
        });
      }
    }

    // 2. Apply search filter
    if (searchTerm.trim() !== '') {
      const term = searchTerm.toLowerCase();
      results = results.filter((item) => {
        if (searchKey) {
          const val = item[searchKey];
          return String(val || '').toLowerCase().includes(term);
        }
        // General fallback search across all values
        return Object.values(item).some(
          (val) => String(val || '').toLowerCase().includes(term)
        );
      });
    }

    // 3. Apply sorting
    if (sortConfig !== null) {
      results.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Accessor functions if specified
        const col = columns.find(c => c.accessor === sortConfig.key);
        if (col && typeof col.accessorFunc === 'function') {
          aValue = col.accessorFunc(a);
          bValue = col.accessorFunc(b);
        }

        if (aValue === undefined || aValue === null) return 1;
        if (bValue === undefined || bValue === null) return -1;

        if (typeof aValue === 'string') {
          return sortConfig.direction === 'ascending'
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue);
        } else {
          return sortConfig.direction === 'ascending'
            ? aValue - bValue
            : bValue - aValue;
        }
      });
    }

    return results;
  }, [data, searchTerm, sortConfig, startDate, endDate, enableDateFilter, dateFilterAccessor, columns, searchKey]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredAndSortedData.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const paginatedData = useMemo(() => {
    const start = (safeCurrentPage - 1) * itemsPerPage;
    return filteredAndSortedData.slice(start, start + itemsPerPage);
  }, [filteredAndSortedData, safeCurrentPage, itemsPerPage]);

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredAndSortedData.length === 0) return;

    // Headers
    const headers = columns.map(col => `"${col.header.replace(/"/g, '""')}"`).join(',');

    // Row Data
    const rows = filteredAndSortedData.map(item => {
      return columns.map(col => {
        let value = '';
        if (typeof col.accessorFunc === 'function') {
          value = col.accessorFunc(item);
        } else if (col.accessor) {
          value = item[col.accessor];
        }
        
        // Formatter/cleaner
        if (value === undefined || value === null) {
          value = '';
        }
        
        const cleanVal = String(value).replace(/"/g, '""');
        return `"${cleanVal}"`;
      }).join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', exportFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Search bar */}
          <div className="relative w-full sm:w-64">
            <input 
              type="text" 
              placeholder={searchPlaceholder}
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-4 py-2.5"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          </div>

          {/* Date range picker if enabled */}
          {enableDateFilter && (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                className="flex-1 min-w-[125px] sm:flex-none text-xs bg-glass-input rounded-xl px-3 py-2 text-gray-300"
              />
              <span className="text-gray-500 text-xs">to</span>
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                className="flex-1 min-w-[125px] sm:flex-none text-xs bg-glass-input rounded-xl px-3 py-2 text-gray-300"
              />
              {(startDate || endDate) && (
                <button 
                  onClick={() => { setStartDate(''); setEndDate(''); setCurrentPage(1); }}
                  className="text-[10px] text-brand-danger hover:underline font-semibold ml-1"
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>

        {/* Exports */}
        <button 
          onClick={handleExportCSV}
          disabled={filteredAndSortedData.length === 0}
          className="w-full md:w-auto shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 bg-white/5 border border-dark-border hover:bg-white/10 hover:text-white rounded-xl text-xs font-semibold text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Grid Table */}
      <div className="bg-glass border border-dark-border rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border bg-white/2">
                {columns.map((col) => (
                  <th 
                    key={col.header}
                    onClick={() => col.sortable !== false && col.accessor && requestSort(col.accessor)}
                    className={`px-3 sm:px-5 py-3 sm:py-4 text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap ${
                      col.sortable !== false && col.accessor ? 'cursor-pointer select-none hover:text-white transition-colors' : ''
                    } ${col.className || ''}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col.header}</span>
                      {col.sortable !== false && col.accessor && sortConfig?.key === col.accessor && (
                        sortConfig.direction === 'ascending' 
                          ? <ChevronUp className="w-3.5 h-3.5 text-brand-primary" /> 
                          : <ChevronDown className="w-3.5 h-3.5 text-brand-primary" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {paginatedData.length > 0 ? (
                paginatedData.map((row, idx) => (
                  <tr key={row.id || row.date || idx} className="hover:bg-white/2 transition-colors">
                    {columns.map((col, colIdx) => (
                      <td 
                        key={colIdx} 
                        className={`px-3 sm:px-5 py-3 sm:py-3.5 text-xs text-gray-300 font-sans ${col.className || ''}`}
                      >
                        {col.render ? col.render(row) : (col.accessor ? row[col.accessor] : '')}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length} className="px-5 py-12 text-center text-gray-500 text-xs">
                    No matching records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="px-4 sm:px-5 py-3 border-t border-dark-border flex flex-col sm:flex-row items-center justify-between gap-2 bg-white/1 text-xs">
            <span className="text-gray-400">
              Showing <span className="font-semibold text-white">{(safeCurrentPage - 1) * itemsPerPage + 1}</span> to{' '}
              <span className="font-semibold text-white">
                {Math.min(safeCurrentPage * itemsPerPage, filteredAndSortedData.length)}
              </span>{' '}
              of <span className="font-semibold text-white">{filteredAndSortedData.length}</span> records
            </span>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage === 1}
                className="p-1.5 rounded-lg border border-dark-border text-gray-400 hover:text-white disabled:opacity-40 disabled:hover:text-gray-400 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-gray-300 font-semibold px-2">
                Page {safeCurrentPage} of {totalPages}
              </span>
              <button 
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage === totalPages}
                className="p-1.5 rounded-lg border border-dark-border text-gray-400 hover:text-white disabled:opacity-40 disabled:hover:text-gray-400 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default DataTable;
