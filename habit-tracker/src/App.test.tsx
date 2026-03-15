import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

function resetStorage() {
  localStorage.clear()
}

describe('Habit Tracker', () => {
  beforeEach(() => {
    resetStorage()
  })

  it('renders the app shell', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /habit tracker/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add habit/i })).toBeInTheDocument()
  })

  it('can add a habit', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getAllByRole('button', { name: /add habit/i })[0])
    const dialog = screen.getByRole('dialog', { name: /add a new habit/i })
    await user.type(within(dialog).getByPlaceholderText(/read 20 pages/i), 'Meditate')
    await user.click(within(dialog).getByRole('button', { name: /^add habit$/i }))

    expect(screen.getByText('Meditate')).toBeInTheDocument()
  })
})

