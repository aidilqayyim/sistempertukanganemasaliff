import React from 'react';
import { supabase } from '../../supabaseClient';
import { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

const Finance = () => {
  const [error, setError] = useState(null);
  const [data, setData] = useState([])

  const [customername, setCustomername] = useState('');
  const [datefrom, setDatefrom] = useState('');
  const [dateto, setDateto] = useState('');
  const [type, setType] = useState('');
  const [paymenttype, setPaymenttype] = useState('');
  const [status, setStatus] = useState('');
  const [createdby, setCreatedby] = useState('');

  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    const fetchEmployeeData = async () => {
      const {data, error} = await supabase.from('employee').select('username');

      if (error) {
        window.alert('Error fetching data: ', error);
      } else {
        setEmployees(data);
      }
    };

    fetchEmployeeData();
  }, []);

  // const handleSearch = async (e) => {
  //  e.preventDefault();

  //   try {
  //     let query = supabase.from('booking').select('*, inventory(*)').ilike('status','In repair');

  //     // Apply filters only if input is filled
  //     if (customerName.trim() !== '') {
  //       query = query.ilike('customername', `%${customerName}%`);
  //     }
  //     if (bookingId.trim() !== '') {
  //       query = query.ilike('bookno', `%${bookingId}%`);
  //     }
  //     if (dropDate !== '') {
  //       query = query.eq('dropdate', dropDate);
  //     }
  //     if (pickupDate !== '') {
  //       query = query.eq('pickupdate', pickupDate);
  //     }
  //     if (itemSearch.trim() !== '') {
  //       query = query.ilike('itemid', `%${itemSearch}%`);      
  //     }

  //     const { data: filteredData, error } = await query.order('pickupdate', { ascending: true });

  //     if (error) throw error;
  //     setData(filteredData || []);
  //   } catch (err) {
  //     setError(err.message);
  //     window.alert(`Error: ${err.message}`);
  //   }
  // };

  // const handleReset = () => {
  //   setCustomerName('');
  //   setDropDate('');
  //   setPickupDate('');
  //   setBookingId('');
  //   setItemSearch('');
  // };
  
  return (
    <div>
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Search Criteria</h2>
        </div>
          <form>
            <div className="py-5 px-10 grid grid-cols-2 gap-x-10 gap-y-2 text-[13.5px]">
              {/* Column 1 */}
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Customer Name</label>
                <input
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none uppercase bg-gray-50"
                  type="text"
                  onChange={(e) => setCustomername(e.target.value)}
                  value={customername}
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Date From</label>
                <input
                  value={datefrom}
                  onChange={(e) => setDatefrom(e.target.value)}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                  type="datetime-local"
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Type</label>
                <div className=" flex w-auto items-center">
                  <select onChange={(e) => setType(e.target.value)} value={type} className='appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50'>
                    <option value="all">ALL</option>
                    <option value="transactions">Transactions</option>                  
                    <option value="goldpurchase">Gold Purchase</option>
                  </select>
                  <ChevronDown
                      size={18}
                      className="pointer-events-none -ml-7 bg-transparent"
                  />
                </div>
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Date To</label>
                <input
                  value={dateto}
                  onChange={(e) => setDateto(e.target.value)}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                  type="datetime-local"
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Payment Type</label>
                <div className=" flex w-auto items-center">
                  <select onChange={(e) => setPaymenttype(e.target.value)} value={paymenttype} className='appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50'>
                    <option value="all">ALL</option>
                    <option value="qr transfer">QR TRANSFER</option>
                    <option value="cash">CASH</option>                  
                    <option value="card">CARD</option>
                  </select>
                  <ChevronDown
                      size={18}
                      className="pointer-events-none -ml-7 bg-transparent"
                  />
                </div>
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Status</label>
                <div className=" flex w-auto items-center">
                  <select onChange={(e) => setStatus(e.target.value)} value={status} className='appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50'>
                    <option value="all">ALL</option>
                    <option value="open">OPEN</option>
                    <option value="closed">CLOSED</option>                  
                    <option value="pending">PENDING</option>
                  </select>
                  <ChevronDown
                      size={18}
                      className="pointer-events-none -ml-7 bg-transparent"
                  />
                </div>
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Created By</label>
                <div className=" flex w-auto items-center">
                  <select onChange={(e) => setCreatedby(e.target.value)} value={createdby} className='appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50 uppercase'>
                    {employees.map((item) => (
                      <option values={item.username} key={item.username}>
                        {item.username}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                      size={18}
                      className="pointer-events-none -ml-7 bg-transparent"
                  />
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
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 transition duration-200 text-sm"
              >
                Reset
              </button>
            </div>
          </form>
      </section>
    </div>
  )
}

export default Finance