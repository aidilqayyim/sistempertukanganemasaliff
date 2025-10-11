import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { ChevronDown } from 'lucide-react';

const Finance = () => {
  const getTodayMidnightLocal = () => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    // Format for datetime-local input (YYYY-MM-DDTHH:MM)
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [customername, setCustomername] = useState('');
  const [datefrom, setDatefrom] = useState(getTodayMidnightLocal());
  const [dateto, setDateto] = useState('');
  const [type, setType] = useState(['transactions', 'goldpurchase', 'installments', 'booking', 'bulkorder']);
  const [paymenttype, setPaymenttype] = useState(['qr transfer', 'cash', 'card']);
  const [createdby, setCreatedby] = useState('');

  // Type and Payment Type options
  const typeOptions = [
    { value: 'transactions', label: 'Transactions' },
    { value: 'goldpurchase', label: 'Gold Purchase' },
    { value: 'installments', label: 'Installments' },
    { value: 'booking', label: 'Booking' },
    { value: 'bulkorder', label: 'Bulk Order' }
  ];

  const paymentTypeOptions = [
    { value: 'qr transfer', label: 'QR TRANSFER' },
    { value: 'cash', label: 'CASH' },
    { value: 'card', label: 'CARD' }
  ];

  const [employees, setEmployees] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const calculateAmountAndCredit = (item) => {
    // PURCHASE: amount = 0.00, credit = -(cashamount + qramount)
    if (item && item.purchaseno) {
      const cash = parseFloat(item.cashamount || 0) || 0;
      const qr = parseFloat(item.qramount || 0) || 0;
      return { amount: 0.00, credit: parseFloat((-1 * (cash + qr)).toFixed(2)) };
    }

    // BOOKING, INSTALLMENTS, BULKORDER, TRANSACTIONS: amount = cash + qr + card, credit = 0.00
    if (
      (item && (item.bookno || item._source === 'booking')) ||
      (item && (item.installmentno || item._source === 'installment' || item._source === 'installment_payment')) ||
      (item && (item.bulkno || item._source === 'bulkorder')) ||
      (item && (item.refno || item._source === 'transaction'))
    ) {
      const cash = parseFloat(item.cashamount || 0) || 0;
      const qr = parseFloat(item.qramount || 0) || 0;
      const card = parseFloat(item.cardamount || 0) || 0;
      return { amount: parseFloat((cash + qr + card).toFixed(2)), credit: 0.00 };
    }

    // Default fallback
    return { amount: 0.00, credit: 0.00 };
  };

  const getPaymentTypes = (item) => {
    const paymentTypes = [];
    const paymentMethods = [];
    
    // Always add the original payment type if it exists
    if (item.paymenttype) {
      paymentTypes.push(item.paymenttype.toUpperCase());
    }
    
    // Add actual payment methods used (only if they're different from the original paymenttype)
    if (parseFloat(item.cashamount || 0) > 0) {
      if (item.paymenttype?.toLowerCase() !== 'cash') {
        paymentMethods.push('CASH');
      }
    }
    if (parseFloat(item.qramount || 0) > 0) {
      if (!['qr', 'qr transfer'].includes(item.paymenttype?.toLowerCase())) {
        paymentMethods.push('QR TRANSFER');
      }
    }
    if (parseFloat(item.cardamount || 0) > 0) {
      if (item.paymenttype?.toLowerCase() !== 'card') {
        paymentMethods.push('CARD');
      }
    }
    
    // Combine payment type and additional methods
    const allPaymentInfo = [...paymentTypes, ...paymentMethods];
    
    return allPaymentInfo.length > 0 ? allPaymentInfo.join(', ') : '-';
  };

  const formatCredit = (credit) => {
    if (credit === 0) return '0.00';
    return credit > 0 ? `+${credit.toFixed(2)}` : credit.toFixed(2);
  };

  const formatDateTimeMY = (input) => {
    if (!input) return '-';
    const date = new Date(input);
    if (isNaN(date)) return '-';
    return date.toLocaleString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).replace(',', '');
  };

  useEffect(() => {
    const fetchEmployeeData = async () => {
      const { data, error } = await supabase.from('employee').select('username');
      if (error) {
        window.alert('Error fetching employee data:', error.message);
      } else {
        setEmployees(data);
      }
    };

    fetchEmployeeData();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    setData([]);
    setHasSearched(false);
    setLoading(true);

    try {
      const filters = (query, table) => {
        if (customername.trim() !== '') {
          query = query.ilike('customername', `%${customername}%`);
        }
        if (datefrom && dateto) {
          query = query.gte('paymenttime', datefrom).lte('paymenttime', dateto);
        } else {
          if (datefrom !== '') {
            query = query.gte('paymenttime', datefrom);
          }
          if (dateto !== '') {
            query = query.lte('paymenttime', dateto);
          }
        }
        // Apply 'closed' status filter to all tables
        query = query.eq('status', 'closed');
        if (createdby.trim() !== '') {
          query = query.eq('employeecreated', createdby);
        }
        return query;
      };

      const fetchTable = async (table) => {
        let query = supabase.from(table).select(`*, inventory:itemid ( name )`);
        query = filters(query, table);
        const { data, error } = await query
          .order('date', { ascending: false })         // primary sort
          .order('paymenttime', { ascending: false }); // secondary sort
        if (error) throw error;
        let filtered = data || [];
        if (paymenttype && paymenttype.length > 0) {
          filtered = filtered.filter(row => {
            // For purchase: only cashamount and qramount
            if (table === 'purchase') {
              let match = false;
              if (paymenttype.includes('cash') && parseFloat(row.cashamount || 0)) match = true;
              if (paymenttype.includes('qr transfer') && parseFloat(row.qramount || 0)) match = true;
              return match;
            } else {
              let match = false;
              if (paymenttype.includes('cash') && parseFloat(row.cashamount || 0)) match = true;
              if (paymenttype.includes('qr transfer') && parseFloat(row.qramount || 0)) match = true;
              if (paymenttype.includes('card') && parseFloat(row.cardamount || 0)) match = true;
              return match;
            }
          });
        }
        return filtered;
      };

      const fetchInstallments = async () => {
        // Show all installments that have at least one payment in installments_payment, regardless of status
        let paymentQuery = supabase.from('installments_payment').select('*');
        if (datefrom && dateto) {
          paymentQuery = paymentQuery.gte('paymenttime', datefrom).lte('paymenttime', dateto);
        } else {
          if (datefrom !== '') {
            paymentQuery = paymentQuery.gte('paymenttime', datefrom);
          }
          if (dateto !== '') {
            paymentQuery = paymentQuery.lte('paymenttime', dateto);
          }
        }
        const { data: allPaymentsRaw, error: paymentError } = await paymentQuery.order('paymenttime', { ascending: false });
        if (paymentError) throw paymentError;

        // Filter payments by selected paymenttype(s) using amount columns only
        let allPayments = allPaymentsRaw || [];
        if (paymenttype && paymenttype.length > 0) {
          allPayments = allPayments.filter(p => {
            let match = false;
            if (paymenttype.includes('cash') && parseFloat(p.cashamount || 0)) match = true;
            if (paymenttype.includes('qr transfer') && parseFloat(p.qramount || 0)) match = true;
            if (paymenttype.includes('card') && parseFloat(p.cardamount || 0)) match = true;
            return match;
          });
        }

        // Get unique installment numbers from filtered payments
        const paymentInstallmentNos = [...new Set(allPayments.map(p => p.installmentno).filter(Boolean))];
        if (paymentInstallmentNos.length === 0) return [];

        // Fetch all installments for those installmentnos, EXCLUDING status 'cancelled'
        let query = supabase.from('installments').select(`*, inventory:itemid ( name )`).in('installmentno', paymentInstallmentNos).not('status', 'eq', 'cancelled');
        if (customername.trim() !== '') {
          query = query.ilike('customername', `%${customername}%`);
        }
        if (createdby.trim() !== '') {
          query = query.eq('employeecreated', createdby);
        }
        const { data: instData, error: instError } = await query.order('date', { ascending: false });
        if (instError) throw instError;
        if (!instData || instData.length === 0) return [];

        // Group payments by installmentno for easy lookup
        const paymentsByInstallment = (allPayments || []).reduce((acc, p) => {
          const key = p.installmentno;
          if (!acc[key]) acc[key] = [];
          acc[key].push(p);
          return acc;
        }, {});

        const results = [];
        for (const inst of instData) {
          const payments = paymentsByInstallment[inst.installmentno] || [];
          for (const p of payments) {
            results.push({
              ...inst,
              cashamount: parseFloat(p.cashamount || 0) || 0,
              qramount: parseFloat(p.qramount || 0) || 0,
              cardamount: parseFloat(p.cardamount || 0) || 0,
              paymenttime: p.paymenttime || inst.paymenttime || null,
              refno: inst.installmentno,
              _source: 'installment_payment',
            });
          }
        }
        return results;
      };

      const fetchBulkOrders = async () => {
        // Fetch bulk orders applying the same filters
        let query = supabase.from('bulkorder').select('*');
        query = filters(query, 'bulkorder');
        const { data: bulkData, error: bulkError } = await query.order('date', { ascending: false });
        if (bulkError) throw bulkError;

        if (!bulkData || bulkData.length === 0) return [];

        // Collect bulknos from closed bulk orders and fetch all related items in one call
        const bulkNos = bulkData.map(b => b.bulkno);
        const { data: allItems } = await supabase
          .from('bulkorder_items')
          .select('*, inventory:itemid ( name )')
          .in('bulkno', bulkNos)
          .order('bulkno', { ascending: false });

        // Group items by bulkno for easy lookup
        const itemsByBulk = (allItems || []).reduce((acc, item) => {
          const key = item.bulkno;
          if (!acc[key]) acc[key] = [];
          acc[key].push(item);
          return acc;
        }, {});

        const results = [];

        for (const bulk of bulkData) {
          // Payment type filtering for bulkorder: check cashamount, qramount, cardamount
          let includeBulk = true;
          if (paymenttype && paymenttype.length > 0) {
            includeBulk = false;
            if (paymenttype.includes('cash') && parseFloat(bulk.cashamount || 0)) includeBulk = true;
            if (paymenttype.includes('qr transfer') && parseFloat(bulk.qramount || 0)) includeBulk = true;
            if (paymenttype.includes('card') && parseFloat(bulk.cardamount || 0)) includeBulk = true;
          }
          if (!includeBulk) continue;

          const items = itemsByBulk[bulk.bulkno] || [];

          if (items.length > 0) {
            // create one report row per item
            for (const item of items) {
              results.push({
                ...bulk,
                // include item-specific data
                inventory: item.inventory,
                itemid: item.itemid,
                quantity: item.quantity,
                refno: bulk.bulkno,
                _source: 'bulkorder',
              });
            }
          } else {
            // no items: include single row
            results.push({
              ...bulk,
              refno: bulk.bulkno,
              _source: 'bulkorder',
            });
          }
        }

        return results;
      };

      let results = [];
      const fetchPromises = [];
      
      if (type.includes('transactions')) {
        fetchPromises.push(fetchTable('transaction').then(data => data.map(item => ({ ...item, _source: 'transaction' }))));
      }
      if (type.includes('goldpurchase')) {
        fetchPromises.push(fetchTable('purchase').then(data => data.map(item => ({ ...item, _source: 'purchase' }))));
      }
      if (type.includes('installments')) {
        fetchPromises.push(fetchInstallments().then(data => data.map(item => ({ ...item, _source: 'installment' }))));
      }
      if (type.includes('booking')) {
        // Fetch bookings, then fetch booking_items for those bookings, but only show one row per booking (bookno), combining all item names
        fetchPromises.push((async () => {
          let bookingQuery = supabase.from('booking').select('*');
          bookingQuery = filters(bookingQuery, 'booking');
          const { data: bookings, error: bookingError } = await bookingQuery
            .order('date', { ascending: false })
            .order('paymenttime', { ascending: false });
          if (bookingError) throw bookingError;
          if (!bookings || bookings.length === 0) return [];

          // Fetch all booking_items for these bookings, including inventory name
          const booknos = bookings.map(b => b.bookno);
          let namesMap = {};
          if (booknos.length > 0) {
            const { data: items, error: itemsError } = await supabase
              .from('booking_items')
              .select('bookno, inventory(name)')
              .in('bookno', booknos);
            if (itemsError) throw itemsError;
            // Map bookno to array of item names
            namesMap = (items || []).reduce((acc, cur) => {
              if (!acc[cur.bookno]) acc[cur.bookno] = [];
              acc[cur.bookno].push(cur.inventory?.name || 'N/A');
              return acc;
            }, {});
          }

          // One report row per booking, with all item names joined
          const results = bookings.map(booking => ({
            ...booking,
            inventory: { name: (namesMap[booking.bookno] || []).join(', ') },
            refno: booking.bookno,
            _source: 'booking',
          }));
          return results;
        })());
      }
      if (type.includes('bulkorder')) {
        fetchPromises.push(fetchBulkOrders().then(data => data.map(item => ({ ...item, _source: 'bulkorder' }))));
      }
      
      if (fetchPromises.length > 0) {
        const allResults = await Promise.all(fetchPromises);
        results = allResults.flat();
      }

      // Sort results by paymenttime only (descending)
      results.sort((a, b) => {
        const timeA = new Date(a.paymenttime || 0).getTime();
        const timeB = new Date(b.paymenttime || 0).getTime();
        return timeB - timeA;
      });
      
      setData(results);
      setHasSearched(true);
      setCurrentPage(1);
      setLoading(false);
    } catch (err) {
      console.error('Search error:', err);
      window.alert(`Error: ${err.message}`);
    }
  };

  const handleTypeChange = (value) => {
    setType(prev => 
      prev.includes(value) 
        ? prev.filter(item => item !== value)
        : [...prev, value]
    );
  };

  const handleTypeCheckAll = (checked) => {
    setType(checked ? typeOptions.map(opt => opt.value) : []);
  };

  const handlePaymentTypeChange = (value) => {
    setPaymenttype(prev => 
      prev.includes(value) 
        ? prev.filter(item => item !== value)
        : [...prev, value]
    );
  };

  const handlePaymentTypeCheckAll = (checked) => {
    setPaymenttype(checked ? paymentTypeOptions.map(opt => opt.value) : []);
  };

  const handleReset = () => {
    setCustomername('');
    setDatefrom('');
    setDateto('');
    setType(['transactions', 'goldpurchase', 'installments', 'booking', 'bulkorder']);
    setPaymenttype(['qr transfer', 'cash', 'card']);
    setCreatedby('');
    setData([]);
    setHasSearched(false);
  };

  const handleNextPage = () => {
    if (currentPage < Math.ceil(data.length / itemsPerPage)) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
    }
  };

  // (Handled above with processedData)

  // Group bulk order items by bulkno for display
  const processDataForDisplay = (data) => {
    const processedData = [];
    const bulkGroups = {};
    let displayIndex = 0;

    // Group bulk order items by bulkno
    data.forEach((item, index) => {
      if (item._source === 'bulkorder' && item.bulkno) {
        if (!bulkGroups[item.bulkno]) {
          bulkGroups[item.bulkno] = {
            items: [],
            displayIndex: displayIndex++,
            originalIndex: index
          };
        }
        bulkGroups[item.bulkno].items.push(item);
      } else {
        processedData.push({
          ...item,
          originalIndex: index,
          displayIndex: displayIndex++,
          isGrouped: false
        });
      }
    });

    // Add one row per bulkno, combining item names
    Object.values(bulkGroups).forEach(group => {
      const firstItem = group.items[0];
      const combinedItemNames = group.items
        .map(item => item.inventory?.name || '')
        .filter(name => name)
        .join(', ');
      processedData.push({
        ...firstItem,
        inventory: { name: combinedItemNames },
        originalIndex: group.originalIndex,
        displayIndex: group.displayIndex,
        isGrouped: true,
        groupSize: 1,
        isFirstInGroup: true
      });
    });

    // Sort by original index to maintain order
    return processedData.sort((a, b) => a.originalIndex - b.originalIndex);
  };

  // Process all data for display and pagination, so that each bulkno counts as one entry
  const processedData = processDataForDisplay(data);
  const totalPages = Math.ceil(processedData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentData = processedData.slice(startIndex, endIndex);
  const startEntry = processedData.length === 0 ? 0 : startIndex + 1;
  const endEntry = Math.min(endIndex, processedData.length);
  const processedCurrentData = currentData;

  const handlePrint = () => {
    const params = new URLSearchParams({
      customername,
      datefrom,
      dateto,
      type,
      paymenttype,
      createdby,
    });
    window.open(`/finance/print?${params.toString()}`, '_blank','noopener','noreferrer');
  };

  return (
    <div>
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Search Criteria</h2>
        </div>
        <form onSubmit={handleSearch}>
          <div className="py-5 px-10 grid grid-cols-2 gap-x-10 gap-y-2 text-[13.5px]">
            {/* Customer Name */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Customer Name</label>
              <input
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none uppercase bg-gray-50"
                type="text"
                value={customername}
                onChange={(e) => setCustomername(e.target.value)}
              />
            </div>

            {/* Date From */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Date From</label>
              <input
                value={datefrom}
                onChange={(e) => setDatefrom(e.target.value)}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                type="datetime-local"
              />
            </div>

            {/* Type */}
            <div className="flex flex-row space-x-10 items-start">
              <label className="w-32 font-semibold text-gray-600 mb-1 mt-2">Type</label>
              <div className="w-80 border border-gray-300 rounded px-3 py-3 bg-gray-50">
                <div className="mb-2">
                  <label className="flex items-center text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={type.length === typeOptions.length}
                      onChange={(e) => handleTypeCheckAll(e.target.checked)}
                      className="mr-2"
                    />
                    CHECK ALL
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {typeOptions.map(option => (
                    <label key={option.value} className="flex items-center text-xs">
                      <input
                        type="checkbox"
                        checked={type.includes(option.value)}
                        onChange={() => handleTypeChange(option.value)}
                        className="mr-2"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Date To */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Date To</label>
              <input
                value={dateto}
                onChange={(e) => setDateto(e.target.value)}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                type="datetime-local"
              />
            </div>

            {/* Payment Type */}
            <div className="flex flex-row space-x-10 items-start">
              <label className="w-32 font-semibold text-gray-600 mb-1 mt-2">Payment Type</label>
              <div className="w-80 border border-gray-300 rounded px-3 py-3 bg-gray-50">
                <div className="mb-2">
                  <label className="flex items-center text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={paymenttype.length === paymentTypeOptions.length}
                      onChange={(e) => handlePaymentTypeCheckAll(e.target.checked)}
                      className="mr-2"
                    />
                    CHECK ALL
                  </label>
                </div>
                <div className="space-y-1">
                  {paymentTypeOptions.map(option => (
                    <label key={option.value} className="flex items-center text-xs">
                      <input
                        type="checkbox"
                        checked={paymenttype.includes(option.value)}
                        onChange={() => handlePaymentTypeChange(option.value)}
                        className="mr-2"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Created By */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Created By</label>
              <div className="flex w-auto items-center">
                <select
                  value={createdby}
                  onChange={(e) => setCreatedby(e.target.value)}
                  className="appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50 uppercase"
                >
                  <option value="">[PLEASE SELECT]</option>
                  {employees.map((item) => (
                    <option key={item.username} value={item.username}>
                      {item.username}
                    </option>
                  ))}
                </select>
                <ChevronDown size={18} className="pointer-events-none -ml-7 bg-transparent" />
              </div>
            </div>
          </div>

          <div className="flex space-x-2 justify-end pr-10 pb-6">
            <button type="submit" className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm">Search</button>
            <button type="button" onClick={handleReset} className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 transition duration-200 text-sm">Reset</button>
          </div>
        </form>
      </section>
      {loading ? (
        <div className="text-gray-500">Checking related records...</div>
      ) : (
        <>
          {hasSearched && (
            <section className="shadow rounded bg-white p-6">
              <div className='flex justify-between items-center mb-4'>
                <h2 className="text-lg font-semibold text-gray-700">Payment Collection List</h2>
                <button onClick={handlePrint} className='bg-gray-700 text-white px-5 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm'>
                  Print
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full table-fixed border">
                  <thead>
                    <tr className="bg-yellow-600 text-white text-sm">
                      <th className="p-1 border w-[40px] text-center font-semibold">No.</th>
                      <th className="p-2 border w-[96px] text-center font-semibold">ID</th>
                      <th className="p-2 border w-[128px] text-center font-semibold">Customer Name</th>
                      <th className="p-2 border w-[112px] text-center font-semibold">Item</th>
                      <th className="p-2 border w-[128px] text-center font-semibold">Payment Type</th>
                      <th className="p-2 border w-[96px] text-center font-semibold">Date Created</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Date & Time Pay</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Amount</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Credit</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Created By</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-600">
                    {processedCurrentData.length > 0 ? (
                      processedCurrentData.map((item, index) => {
                        const { amount, credit } = calculateAmountAndCredit(item);
                        const shouldShowGroupedData = !item.isGrouped || item.isFirstInGroup;
                        
                        return (
                          <tr
                            key={`${item.refno || item.purchaseno || item.bookno || item.bulkno}-${index}`}
                            className={`uppercase text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}
                          >
                            {/* No. - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {startIndex + item.displayIndex + 1}
                              </td>
                            )}
                            
                            {/* ID - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {item.refno || item.purchaseno || item.bookno || item.bulkno || ''}
                              </td>
                            )}
                            
                            {/* Customer Name - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {item.customername}
                              </td>
                            )}
                            
                            {/* Item - always individual */}
                            <td className="px-1 py-2 border text-center align-top break-words">{item.inventory?.name || ''}</td>
                            
                            {/* Payment Type - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {getPaymentTypes(item)}
                              </td>
                            )}
                            
                            {/* Date Created - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {formatDateTimeMY(item.date)}
                              </td>
                            )}
                            
                            {/* Date & Time Pay - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {formatDateTimeMY(item.paymenttime)}
                              </td>
                            )}
                            
                            {/* Amount - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {amount.toFixed(2)}
                              </td>
                            )}
                            
                            {/* Credit - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {formatCredit(credit)}
                              </td>
                            )}
                            
                            {/* Created By - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {item.employeecreated || '-'}
                              </td>
                            )}
                            
                            {/* Status - grouped for bulk orders */}
                            {shouldShowGroupedData && (
                              <td 
                                className="px-1 py-2 border text-center align-top break-words" 
                                rowSpan={item.isGrouped ? item.groupSize : 1}
                              >
                                {item.status || '-'}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="11" className="p-4 text-center text-gray-500">
                          No data found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-2 flex justify-between items-center space-x-1 text-[13px] font-normal text-gray-600">
                <h1>
                  Showing {startEntry} to {endEntry} of {processedData.length} entries
                </h1>
                <div className="space-x-1">
                  {currentPage > 1 && (
                    <button
                      onClick={handlePreviousPage}
                      className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800 transition duration-200 text-sm"
                    >
                      Back
                    </button>
                  )}
                  {currentPage < totalPages && (
                    <button
                      onClick={handleNextPage}
                      className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800 transition duration-200 text-sm"
                    >
                      Next
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default Finance;
