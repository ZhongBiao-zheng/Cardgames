import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders the homepage first', () => {
    render(<App />)

    expect(screen.getByText('三国杀 1v1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '开始游戏' })).toBeInTheDocument()
  })

  it('navigates from homepage to mode selection and identity reveal', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: '开始游戏' }))
    expect(screen.getByText('先做扎实的 1v1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '进入 1v1 模式' }))
    expect(screen.getByText('抽取身份牌')).toBeInTheDocument()
    expect(screen.getByText('点击一张牌，翻面查看你的身份')).toBeInTheDocument()
  })
})
