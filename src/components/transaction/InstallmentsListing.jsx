import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';

const InstallmentsListing = () => {
  const [data, setData] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [installmentNo, setInstallmentNo] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [sortByUnfinished, setSortByUnfinished] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;
  const [installmentPayments, setInstallmentPayments] = useState({});

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  // Fetch installment payments data
  useEffect(() => {
    const fetchInstallmentPayments = async () => {
      if (data.length === 0) return;
      
      try {
        const installmentNos = data.map(item => item.installmentno);
        const { data: payments, error } = await supabase
          .from('installments_payment')
          .select('installmentno, cashamount, qramount')
          .in('installmentno', installmentNos);

        if (error) throw error;

        // Group payments by installmentno and calculate total paid
        const paymentsMap = {};
        payments?.forEach(payment => {
          const installmentNo = payment.installmentno;
          if (!paymentsMap[installmentNo]) {
            paymentsMap[installmentNo] = 0;
          }
          const cashAmount = parseFloat(payment.cashamount || 0);
          const qrAmount = parseFloat(payment.qramount || 0);
          paymentsMap[installmentNo] += cashAmount + qrAmount;
        });

        setInstallmentPayments(paymentsMap);
      } catch (err) {
        console.error('Error fetching installment payments:', err);
      }
    };

    fetchInstallmentPayments();
  }, [data]);

  const calculateDueLeft = (installment) => {
    const total = parseFloat(installment.total || 0);
    if (!installment.total || total === 0) {
      return "Not determined yet";
    }
    const totalPaid = installmentPayments[installment.installmentno] || 0;
    return (total - totalPaid).toFixed(2);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('installments')
        .select('*, inventory(name, itemid)')
        .order('installmentno', { ascending: false });

        if (error) throw error;
        setData(data || []);
    } catch (err) {
        alert(err.message);
        window.alert(`Error: ${err.message}`);
    } finally {
        setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      let query = supabase.from('installments').select('*, inventory(*)');

      if (customerName) query = query.ilike('customername', `%${customerName}%`);
      if (installmentNo) query = query.ilike('installmentno', `%${installmentNo}%`);
      if (itemSearch) query = query.ilike('inventory.name', `%${itemSearch}%`);
      if (status) query = query.ilike('status', `%${status}%`);
      if (fromDate) {
        const fromISO = new Date(fromDate).toISOString();
        query = query.gte('date', fromISO);
      }
      if (toDate) {
        const toEndOfDay = new Date(toDate);
        toEndOfDay.setHours(23, 59, 59, 999);
        const toISO = toEndOfDay.toISOString();
        query = query.lte('date', toISO);
      }
      
      const { data: filteredData, error } = await query.order('installmentno', { ascending: false });
    
      if (error) throw error;
      setData(filteredData || []);
      setCurrentPage(1);
    } catch (err) {
      alert(err.message);
      window.alert(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCustomerName('');
    setInstallmentNo('');
    setFromDate('');
    setToDate('');
    setItemSearch('');
    setStatus('');
    setSortByUnfinished(false);
    fetchData();
  };

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.selectedItem) {
        setItemSearch(event.data.selectedItem);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleSearchClick = () => {
    window.open(
      '/inventory/itemPopup',
      'SearchPopup',
      'width=800,height=600,resizable=yes,scrollbars=yes'
    );
  };

  const totalPages = Math.ceil(data.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  
  // Apply sorting based on sortByUnfinished checkbox
  const sortedData = sortByUnfinished ? 
    [...data].sort((a, b) => {
      const dueLeftA = parseFloat(calculateDueLeft(a));
      const dueLeftB = parseFloat(calculateDueLeft(b));
      
      // First sort by unfinished payments (non-zero due left comes first)
      const isUnfinishedA = dueLeftA !== 0;
      const isUnfinishedB = dueLeftB !== 0;
      
      if (isUnfinishedA && !isUnfinishedB) return -1;
      if (!isUnfinishedA && isUnfinishedB) return 1;
      
      // Then sort by date (newest first)
      return new Date(b.date) - new Date(a.date);
    }) : data;
  
  const currentData = sortedData.slice(startIndex, startIndex + itemsPerPage);
  const startEntry = sortedData.length === 0 ? 0 : startIndex + 1;
  const endEntry = Math.min(startIndex + itemsPerPage, sortedData.length);

  return (
    <div>
      {/* Search Section */}
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Filter By</h2>
        </div>
        <form onSubmit={handleSearch}>
          <div className="py-5 px-10 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2 text-sm">
            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Customer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              />
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Installment No</label>
              <input
                type="text"
                value={installmentNo}
                onChange={(e) => setInstallmentNo(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              />
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              >
                <option value="">[Please select]</option>
                <option value="open">OPEN</option>
                <option value="closed">CLOSED</option>
                <option value="pending">PENDING</option>
                <option value="cancelled">CANCELLED</option>
              </select>
            </div>

            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-3">
                <label className="w-24 font-semibold text-gray-600">Date From</label>
                <input
                  type="datetime-local"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="border w-40 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                />
              </div>
              <div className="flex items-center space-x-3">
                <label className="w-16 font-semibold text-gray-600">Date To</label>
                <input
                  type="datetime-local"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="border w-40 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                />
              </div>
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Item</label>
              <div className="flex flex-1 space-x-2">
                <input
                  className="border w-60 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs bg-gray-50 uppercase"
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  readOnly
                />
                <div
                  onClick={handleSearchClick}
                  className="border w-10 h-8 border-gray-300 rounded flex items-center justify-center py-1 px-2 cursor-pointer hover:bg-gray-100 duration-200"
                >
                  <Search size={18} />
                </div>
              </div>
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600"></label>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="sortByUnfinished"
                  checked={sortByUnfinished}
                  onChange={(e) => setSortByUnfinished(e.target.checked)}
                  className="h-4 w-4 text-yellow-600 border-gray-300 focus:ring-yellow-500"
                />
                <label htmlFor="sortByUnfinished" className="text-sm font-medium text-gray-700">
                  Sort by unfinished payments
                </label>
              </div>
            </div>
          </div>
            <div className="flex space-x-2 justify-end pr-10 pb-6">
              <button
                type="submit"
                className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm"
              >
                Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 transition duration-200 text-sm"
              >
                Reset
              </button>
            </div>
        </form>
      </section>

      {/* Results Table */}
      <section className="shadow rounded bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">Installments Listing</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full border table-fixed">
            <thead>
              <tr className="bg-yellow-600 text-white text-sm">
                <th className="p-1 border w-[10px] text-center font-semibold">No</th>
                <th className="border w-[80px] text-center font-semibold">Date</th>
                <th className="p-2 border w-[80px] font-semibold">Installment No</th>
                <th className="p-2 border w-[150px] font-semibold">Customer Name</th>
                <th className="p-2 border w-[150px] font-semibold">Item ID</th>
                <th className="p-2 border w-[150px] font-semibold">Item Name</th>
                <th className="p-2 border w-[150px] font-semibold">Due Left</th>
                <th className="p-2 border w-[150px] font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 text-[13.5px]">
              {loading ? (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : currentData.length > 0 ? (
                currentData.map((item, index) => (
                  <tr
                    key={item.installmentno}
                    className={`${
                      item.status === 'closed'
                        ? 'bg-green-100 text-green-800'
                        : item.status === 'pending' || item.status === 'reopened'
                        ? 'bg-pink-100 text-pink-800'
                        : item.status === 'cancelled'
                        ? 'bg-red-100 text-red-600'
                        : 'bg-yellow-100 text-yellow-800' 
                    }`}
                  >
                    <td className="px-1 pb-2 pt-2 border align-top text-center break-words whitespace-normal">
                      {startIndex + index + 1}
                    </td>
                    <td className="pt-2 pb-2 border align-top text-center break-words whitespace-normal uppercase">
                      {item.date
                        ? new Date(item.date)
                            .toLocaleString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
                            })
                            .replace(',', '')
                        : '-'}
                    </td>
                    <td className="pt-2 pb-2 px-3 border text-center align-top uppercase break-words">
                      <Link
                        to={`/transaction/installmentsDetails?InstallmentNo=${item.installmentno}`}
                        className="text-blue-500 underline hover:text-blue-700"
                      >
                        {item.installmentno || '-'}
                      </Link>
                    </td>
                    <td className="pt-2 pb-2 border align-top text-center uppercase break-words">{item.customername || '-'}</td>
                    <td className="pt-2 pb-2 border align-top text-center uppercase break-words">{item.itemid || '-'}</td>
                    <td className="pt-2 pb-2 border align-top text-center uppercase break-words">{item.inventory?.name || 'N/A'}</td>
                    <td className="pt-2 pb-2 border align-top text-center uppercase break-words">{calculateDueLeft(item)}</td>
                    <td className="pt-2 pb-2 border align-top text-center uppercase break-words">
                      {item.status || '-'}
                      <div className=" text-gray-600">({item.employeecreated || '-'})</div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="text-center p-4 text-gray-500">
                    No installments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex justify-between text-sm text-gray-600">
          <span>
            Showing {startEntry} to {endEntry} of {sortedData.length} entries
          </span>
          <div className="space-x-2">
            {currentPage > 1 && (
              <button
                onClick={() => setCurrentPage((p) => p - 1)}
                className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800"
              >
                Back
              </button>
            )}
            {currentPage < totalPages && (
              <button
                onClick={() => setCurrentPage((p) => p + 1)}
                className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default InstallmentsListing;
