import React from 'react'

const BookingListing = () => {
  return (
    <div>
        {/* Search Criteria like the screenshot */}
        <section className="bg-white shadow rounded mb-6">
          <div className="border-b bg-yellow-50 p-4">
            <h2 className="text-xl font-bold text-yellow-700">Filter By</h2>
          </div>

          <div className="flex gap-4 p-6">
            <button className="bg-yellow-600 text-white px-4 py-2 rounded hover:bg-yellow-700 duration-100">Search</button>
            <button className="bg-red-800 px-4 py-2 rounded text-white duration-100 hover:bg-red-900">Reset</button>
          </div>
        </section>

        
        {/* Recent Result Table */}
        <section className="shadow rounded bg-white p-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Recent Booking Listing</h2>
          <div className="">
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
                  <td className="p-2 border text-center">001</td>
                  <td className="p-2 border text-center">08/05/2025</td>
                  <td className="p-2 border text-center">Nur Aisyah</td>
                  <td className="p-2 border text-center">Emas</td>
                  <td className="p-2 border text-center">10g</td>
                  <td className="p-2 border text-center">RM 3,200</td>
                  <td className="p-2 border text-center">
                    <button className="text-blue-500 underline">View</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
    </div>
  )
}

export default BookingListing