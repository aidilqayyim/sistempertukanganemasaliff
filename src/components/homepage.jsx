import React from "react";

const App = () => {
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-yellow-700 text-white p-4 space-y-4">
        <h2 className="text-xl font-bold">LOGO</h2>
        <nav className="space-y-2">
          <a href="#" className="block hover:bg-yellow-900 p-2 rounded">Invoice</a>
          <a href="#" className="block hover:bg-yellow-900 p-2 rounded">Booking Receipts</a>
          <a href="#" className="block hover:bg-yellow-900 p-2 rounded">Used Gold Receipts</a>
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        {/* Top Header */}
        <header className="bg-white shadow p-4 mb-6">
          <h1 className="text-2xl font-bold text-yellow-800">Dashboard</h1>
          <p className="text-sm text-gray-500">Welcome to the Jewellery Shop Management System</p>
        </header>

        {/* Search Criteria like the screenshot */}
<section className="bg-white p-6 shadow rounded mb-6">
  
  <div className="mb-4">
    <label className="block font-medium text-gray-720 mb-1">Customer Name:</label>
    <input type="text" placeholder="Customer Name" className="w-full border p-2 rounded" />
  </div>

  <div className="mb-4">
    <label className="block font-medium text-gray-700 mb-1">Type:</label>
    <select className="w-40 border p-2 rounded">
      <option>Gold</option>
      <option>Silver</option>
      <option>Suasa</option>
    </select>
  </div>

  <div className="overflow-auto mb-4">
    <table className="min-w-full table-auto border border-gray-300 text-sm">
      <thead className="bg-gray-100">
        <tr>
          <th className="border p-2">Item Code</th>
          <th className="border p-2">Description</th>
          <th className="border p-2">Weight</th>
          <th className="border p-2">RM/gram</th>
          <th className="border p-2">Gold Price</th>
          <th className="border p-2">Workmanship</th>
        </tr>
      </thead>
      <tbody>
        {[...Array(3)].map((_, i) => (
          <tr key={i}>
            <td className="border p-2"><input type="text" className="w-full" /></td>
            <td className="border p-2"><input type="text" className="w-full" /></td>
            <td className="border p-2"><input type="text" className="w-full" /></td>
            <td className="border p-2"><input type="text" className="w-full" /></td>
            <td className="border p-2"><input type="text" className="w-full" /></td>
            <td className="border p-2"><input type="text" className="w-full" /></td>
          </tr>
        ))}
        <tr>
          <td colSpan="4" className="border p-2 text-right font-bold">Total</td>
          <td colSpan="2" className="border p-2"></td>
        </tr>
      </tbody>
    </table>
  </div>

  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
    <div>
      <label className="block mb-1 text-gray-700">Salesman:</label>
      <input type="text" placeholder="Salesman" className="border p-2 rounded w-full" />
    </div>
    <div>
      <label className="block mb-1 text-gray-700">Payment Type:</label>
      <select className="border p-2 rounded w-full">
        <option>Select Payment</option>
      </select>
    </div>
    <div>
      <label className="block mb-1 text-gray-700">Gold Price Today (RM/g):</label>
      <input type="text" className="border p-2 rounded w-full" />
    </div>
  </div>

  <div className="flex gap-4">
    <button className="bg-yellow-600 text-white px-4 py-2 rounded">Save</button>
    <button className="bg-gray-300 px-4 py-2 rounded">Print</button>
    <button className="bg-red-300 px-4 py-2 rounded">Cancel</button>
  </div>
</section>


        {/* Recent Result Table */}
        <section className="bg-white p-4 shadow rounded">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Recent Invoices</h2>
          <div className="overflow-auto">
            <table className="min-w-full table-auto border">
              <thead>
                <tr className="bg-yellow-600 text-white text-sm">
                  <th className="p-2 border">No</th>
                  <th className="p-2 border">Date</th>
                  <th className="p-2 border">Customer</th>
                  <th className="p-2 border">Type</th>
                  <th className="p-2 border">Weight</th>
                  <th className="p-2 border">Total</th>
                  <th className="p-2 border">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-sm">
                  <td className="p-2 border">001</td>
                  <td className="p-2 border">08/05/2025</td>
                  <td className="p-2 border">Nur Aisyah</td>
                  <td className="p-2 border">Emas</td>
                  <td className="p-2 border">10g</td>
                  <td className="p-2 border">RM 3,200</td>
                  <td className="p-2 border">
                    <button className="text-blue-500 underline">View</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;
